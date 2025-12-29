import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { getProjectId, handleApiError, successResponse } from "@/lib/apiUtils";
import { getVideoAdapter } from "@/lib/videoAdapters";
import '@/lib/videoAdapters/localAdapter';
import '@/lib/videoAdapters/volcengineAdapter';
import { emitTaskUpdate, emitTaskComplete, emitPanelUpdate } from "@/lib/socket";
import * as fs from "node:fs";
import * as path from "node:path";

export const dynamic = 'force-dynamic';

// Define task types for stats filtering
interface TaskWithPanel {
    id: string;
    status: string;
    type: string;
    panelId: string | null;
    externalId: string | null;
    model: string | null;
    resultUrl: string | null;
    error: string | null;
    createdAt: Date;
    panel?: {
        id: string;
        order: number;
        action: string;
    } | null;
}

/**
 * Download a remote video file to local storage
 * Returns the local path (relative to /public) or null if download fails
 */
async function downloadVideoToLocal(remoteUrl: string, projectId: string, panelId: string): Promise<string | null> {
    try {
        // Create directory if it doesn't exist
        const videoDir = path.join(process.cwd(), "public", "video", "generated", projectId);
        if (!fs.existsSync(videoDir)) {
            fs.mkdirSync(videoDir, { recursive: true });
        }

        // Generate filename with timestamp to avoid conflicts
        const timestamp = Date.now();
        const filename = `${panelId}_${timestamp}.mp4`;
        const localPath = path.join(videoDir, filename);

        // Download the file
        console.log(`[TaskPoll] Downloading video from ${remoteUrl.substring(0, 100)}...`);
        const response = await fetch(remoteUrl);
        if (!response.ok) {
            console.error(`[TaskPoll] Download failed: ${response.status} ${response.statusText}`);
            return null;
        }

        const buffer = await response.arrayBuffer();
        fs.writeFileSync(localPath, Buffer.from(buffer));

        // Return relative path for database storage
        const relativePath = `/video/generated/${projectId}/${filename}`;
        console.log(`[TaskPoll] Video saved to ${relativePath}`);
        return relativePath;
    } catch (err) {
        console.error(`[TaskPoll] Failed to download video:`, err);
        return null;
    }
}

/**
 * GET /api/projects/:id/tasks
 * Get all async tasks for a project, optionally filtered by status or type
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const projectId = await getProjectId(params);
        const { searchParams } = new URL(req.url);
        const status = searchParams.get("status");
        const type = searchParams.get("type");
        const panelId = searchParams.get("panelId");

        // Build where clause
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const where: any = { projectId };
        if (status) where.status = status;
        if (type) where.type = type;
        if (panelId) where.panelId = panelId;

        const tasks: TaskWithPanel[] = await prisma.asyncTask.findMany({
            where,
            orderBy: { createdAt: "desc" },
            include: {
                panel: {
                    select: {
                        id: true,
                        order: true,
                        action: true,
                    },
                },
            },
        });

        // Summary stats
        const stats = {
            total: tasks.length,
            pending: tasks.filter((t) => t.status === "PENDING").length,
            running: tasks.filter((t) => t.status === "RUNNING").length,
            succeeded: tasks.filter((t) => t.status === "SUCCEEDED").length,
            failed: tasks.filter((t) => t.status === "FAILED").length,
        };

        return successResponse({ tasks, stats });
    } catch (error) {
        return handleApiError(error, "fetch tasks");
    }
}

/**
 * POST /api/projects/:id/tasks
 * Poll external APIs for task status updates and update database
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    try {
        const projectId = await getProjectId(params);

        // Find all running tasks that have external IDs
        const runningTasks = await prisma.asyncTask.findMany({
            where: {
                projectId,
                status: { in: ["PENDING", "RUNNING"] },
                externalId: { not: null },
            },
        });

        if (runningTasks.length === 0) {
            return successResponse({ message: "No pending tasks to poll", updated: 0 });
        }

        let updatedCount = 0;
        const results: Array<{ taskId: string; status: string; error?: string }> = [];

        for (const task of runningTasks) {
            if (task.type !== "VIDEO_GENERATION" || !task.externalId || !task.model) {
                continue;
            }

            try {
                // Get the adapter for this model
                const adapter = getVideoAdapter(task.model);
                if (!adapter || !adapter.checkStatus) {
                    results.push({ taskId: task.id, status: "skipped", error: "No adapter or checkStatus method" });
                    continue;
                }

                // Check task status
                const statusResult = await adapter.checkStatus(task.externalId);

                // Map status
                let newStatus = task.status;
                let resultUrl: string | null = null;
                let error: string | null = null;

                switch (statusResult.status) {
                    case "pending":
                        newStatus = "PENDING";
                        break;
                    case "processing":
                        newStatus = "RUNNING";
                        break;
                    case "completed":
                        newStatus = "SUCCEEDED";
                        // Use assetUrl from the interface
                        resultUrl = statusResult.assetUrl || null;
                        break;
                    case "failed":
                        newStatus = "FAILED";
                        error = statusResult.error || "Unknown error";
                        break;
                }

                // Update task in database
                if (newStatus !== task.status || resultUrl) {
                    await prisma.asyncTask.update({
                        where: { id: task.id },
                        data: {
                            status: newStatus as "PENDING" | "RUNNING" | "SUCCEEDED" | "FAILED",
                            resultUrl,
                            error,
                            progress: statusResult.status === "processing" ? 50 : undefined,
                        },
                    });

                    // If completed, also update the panel's videoUrl
                    console.log(`[TaskPoll] Task ${task.id} finished. Status: ${newStatus}, ResultUrl: ${resultUrl}, PanelId: ${task.panelId}, Model: ${task.model}`);

                    if (newStatus === "SUCCEEDED" && resultUrl && task.panelId) {
                        try {
                            // Check if this is a remote URL that needs to be downloaded
                            let videoUrlToSave = resultUrl;
                            if (resultUrl.startsWith('http://') || resultUrl.startsWith('https://')) {
                                // Download remote video to local storage
                                const localPath = await downloadVideoToLocal(resultUrl, projectId, task.panelId);
                                if (localPath) {
                                    videoUrlToSave = localPath;
                                } else {
                                    console.warn(`[TaskPoll] Failed to download video, falling back to remote URL`);
                                }
                            }

                            // Update videoUrl (Critical)
                            await prisma.panel.update({
                                where: { id: task.panelId },
                                data: {
                                    videoUrl: videoUrlToSave,
                                },
                            });
                            console.log(`[TaskPoll] Panel ${task.panelId} updated with videoUrl: ${videoUrlToSave}`);

                            // Update resultUrl in results for websocket emit
                            resultUrl = videoUrlToSave;

                            // Then try to update videoModel (Non-critical / Susceptible to schema drift)
                            try {
                                const updated = await prisma.panel.update({
                                    where: { id: task.panelId },
                                    data: {
                                        videoModel: task.model,
                                    },
                                });
                                console.log(`[TaskPoll] Panel ${task.panelId} updated with videoModel: ${updated.videoModel}`);
                            } catch (modelErr) {
                                console.error(`[TaskPoll] Failed to update videoModel for panel ${task.panelId} (Schema drift?):`, modelErr);
                            }

                        } catch (err) {
                            console.error(`[TaskPoll] Failed to update panel ${task.panelId} videoUrl:`, err);
                        }
                    } else if (newStatus === "SUCCEEDED") {
                        console.warn(`[TaskPoll] Task SUCCEEDED but panel update skipped! resultUrl=${!!resultUrl}, panelId=${task.panelId}`);
                    }

                    updatedCount++;
                    results.push({ taskId: task.id, status: newStatus });

                    // Emit WebSocket updates for real-time notification
                    if (newStatus === "SUCCEEDED" || newStatus === "FAILED") {
                        emitTaskComplete({
                            taskId: task.id,
                            projectId,
                            panelId: task.panelId,
                            status: newStatus,
                            resultUrl: resultUrl,
                            error: error,
                        });

                        // Also emit panel update if video was generated
                        if (newStatus === "SUCCEEDED" && resultUrl && task.panelId) {
                            emitPanelUpdate({
                                panelId: task.panelId,
                                projectId,
                                status: "APPROVED",
                                videoUrl: resultUrl,
                            });
                        }
                    } else {
                        emitTaskUpdate({
                            taskId: task.id,
                            projectId,
                            panelId: task.panelId,
                            status: newStatus,
                            progress: statusResult.status === "processing" ? 50 : undefined,
                        });
                    }
                } else {
                    results.push({ taskId: task.id, status: "unchanged" });
                }
            } catch (err) {
                const errorMessage = err instanceof Error ? err.message : "Unknown error";
                results.push({ taskId: task.id, status: "error", error: errorMessage });
            }
        }

        return successResponse({
            message: `Polled ${runningTasks.length} tasks, updated ${updatedCount}`,
            updated: updatedCount,
            results,
        });
    } catch (error) {
        return handleApiError(error, "poll tasks");
    }
}
