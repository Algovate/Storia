import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { getProjectId, handleApiError, successResponse } from "@/lib/apiUtils";
import { getVideoAdapter } from "@/lib/videoAdapters";
import '@/lib/videoAdapters/localAdapter';
import '@/lib/videoAdapters/volcengineAdapter';
import { emitTaskUpdate, emitTaskComplete, emitPanelUpdate } from "@/lib/socket";
import { downloadProjectVideo } from "@/lib/exportUtils";
import { SunoAdapter } from "@/lib/musicAdapters/sunoAdapter";
import { parseSoundDesignSpec, serializeSoundDesignSpec } from "@/lib/soundDesign";
import { AsyncTaskType } from "@prisma/client";
import { SoundEffectTrigger } from "@/types/project";
import path from "path";
import fs from "fs";
import { mixVideoForPanel } from "@/lib/videoMixing";

export const dynamic = 'force-dynamic';

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Handle Suno API task polling and audio download
 */
async function handleSunoTaskPoll(
    task: { id: string; type: AsyncTaskType; externalId: string | null; panelId: string | null; status: string; metadata: string | null },
    projectId: string
): Promise<{ taskId: string; status: string; error?: string; updated?: boolean } | null> {
    // Ensure externalId is not null (should be checked before calling this function)
    if (!task.externalId) {
        return { taskId: task.id, status: "error", error: "Task has no external ID" };
    }

    const externalId = task.externalId; // TypeScript now knows this is string (not null)

    try {
        const apiKey = process.env.SUNO_API_KEY;
        if (!apiKey) {
            return { taskId: task.id, status: "error", error: "Suno API key not configured" };
        }

        const suno = new SunoAdapter(apiKey);
        const statusResults = await suno.getStatus([externalId]);
        const statusResult = statusResults[0];

        if (!statusResult) {
            return { taskId: task.id, status: "error", error: "No status result from Suno API" };
        }

        // Map Suno status to AsyncTask status
        const statusMap = getSunoStatusMap();

        const mapped = statusMap[statusResult.status] || { status: "RUNNING" as const };
        const newStatus = mapped.status;
        let resultUrl: string | null = statusResult.status === "complete" ? (statusResult.audio_url || null) : null;
        const error: string | null = statusResult.status === "error" ? (statusResult.error || "Suno generation failed") : null;

        // Update task in database
        if (newStatus !== task.status || resultUrl) {
            await prisma.asyncTask.update({
                where: { id: task.id },
                data: {
                    status: newStatus,
                    resultUrl,
                    error,
                    progress: mapped.progress,
                },
            });

            // If completed, download audio and update soundDesignSpec
            if (newStatus === "SUCCEEDED" && resultUrl && task.panelId) {
                resultUrl = await downloadAndUpdateSunoAudio(
                    suno,
                    {
                        id: task.id,
                        type: task.type,
                        externalId: externalId,
                        panelId: task.panelId,
                        metadata: task.metadata,
                    },
                    resultUrl
                );
            }

            // Emit WebSocket updates
            if (newStatus === "SUCCEEDED" || newStatus === "FAILED") {
                emitTaskComplete({
                    taskId: task.id,
                    projectId,
                    panelId: task.panelId,
                    status: newStatus,
                    resultUrl: resultUrl || undefined,
                    error: error || undefined,
                });
            } else {
                emitTaskUpdate({
                    taskId: task.id,
                    projectId,
                    panelId: task.panelId,
                    status: newStatus,
                    progress: mapped.progress,
                });
            }

            return { taskId: task.id, status: newStatus, error: error || undefined, updated: true };
        }

        return { taskId: task.id, status: "unchanged" };
    } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Unknown error";
        return { taskId: task.id, status: "error", error: errorMessage };
    }
}

// ============================================================================
// Constants
// ============================================================================

const MUSIC_DIR = 'music';
const BGM_PREFIX = 'bgm_';
const SFX_PREFIX = 'sfx_';
const AUDIO_EXTENSION = '.mp3';

const SUNO_STATUS_MAP: Record<string, { status: "PENDING" | "RUNNING" | "SUCCEEDED" | "FAILED"; progress?: number }> = {
    "submitted": { status: "RUNNING", progress: 25 },
    "processing": { status: "RUNNING", progress: 50 },
    "complete": { status: "SUCCEEDED", progress: 100 },
    "error": { status: "FAILED" },
};

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Get Suno status mapping
 */
function getSunoStatusMap() {
    return SUNO_STATUS_MAP;
}

/**
 * Get filename for Suno audio based on task type
 */
function getSunoAudioFilename(taskType: AsyncTaskType, externalId: string): string {
    const prefix = taskType === AsyncTaskType.BGM_GENERATION ? BGM_PREFIX : SFX_PREFIX;
    return `${prefix}${externalId}${AUDIO_EXTENSION}`;
}

/**
 * Update SFX trackId in soundEffects array
 */
function updateSFXTrackId(
    soundEffects: SoundEffectTrigger[],
    metadata: string | null,
    trackId: string
): void {
    const parsedMetadata = metadata ? JSON.parse(metadata) : {};
    const sfxType = parsedMetadata.type;

    if (sfxType) {
        // Try to find SFX matching the type that doesn't have a trackId yet
        const matchingSfx = soundEffects.find(
            (s: SoundEffectTrigger) => s.type === sfxType && !s.trackId
        );
        if (matchingSfx) {
            matchingSfx.trackId = trackId;
            return;
        }
    }

    // Fallback: update the first one without trackId
    const sfxWithoutTrackId = soundEffects.find((s: SoundEffectTrigger) => !s.trackId);
    if (sfxWithoutTrackId) {
        sfxWithoutTrackId.trackId = trackId;
    }
}

/**
 * Download Suno audio and update panel's soundDesignSpec
 */
async function downloadAndUpdateSunoAudio(
    suno: SunoAdapter,
    task: { id: string; type: AsyncTaskType; externalId: string; panelId: string; metadata: string | null },
    audioUrl: string
): Promise<string> {
    try {
        const filename = getSunoAudioFilename(task.type, task.externalId);
        const publicDir = path.join(process.cwd(), 'public', MUSIC_DIR);

        if (!fs.existsSync(publicDir)) {
            fs.mkdirSync(publicDir, { recursive: true });
        }

        const localPath = path.join(publicDir, filename);

        // Download if not exists
        if (!fs.existsSync(localPath)) {
            await suno.downloadAudio(audioUrl, localPath);
            console.log(`[TaskPoll] Downloaded ${task.type} audio: ${filename} -> ${localPath}`);
        } else {
            console.log(`[TaskPoll] Audio already exists: ${filename}, skipping download`);
        }

        const relativePath = `/${MUSIC_DIR}/${filename}`;

        // Update panel's soundDesignSpec with trackId
        const panel = await prisma.panel.findUnique({
            where: { id: task.panelId },
            select: { soundDesignSpec: true },
        });

        if (panel) {
            const spec = parseSoundDesignSpec(panel.soundDesignSpec);
            const trackId = task.externalId;

            if (task.type === AsyncTaskType.BGM_GENERATION && spec?.bgm) {
                spec.bgm.trackId = trackId;
            } else if (task.type === AsyncTaskType.SFX_GENERATION && spec?.soundEffects) {
                updateSFXTrackId(spec.soundEffects, task.metadata, trackId);
            }

            // Update panel with new soundDesignSpec
            await prisma.panel.update({
                where: { id: task.panelId },
                data: {
                    soundDesignSpec: serializeSoundDesignSpec(spec),
                },
            });

            console.log(`[TaskPoll] Updated panel ${task.panelId} soundDesignSpec with trackId: ${trackId}`);
        }

        // Update resultUrl to local path
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { resultUrl: relativePath },
        });

        return relativePath;
    } catch (err) {
        console.error(`[TaskPoll] Failed to download/update audio for task ${task.id}:`, err);
        return audioUrl; // Return original URL on error
    }
}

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
            // Handle Suno API tasks (BGM and SFX generation)
            if ((task.type === AsyncTaskType.BGM_GENERATION || task.type === AsyncTaskType.SFX_GENERATION) && task.externalId && task.model === "suno") {
                const result = await handleSunoTaskPoll(task, projectId);
                if (result) {
                    updatedCount += result.updated ? 1 : 0;
                    results.push(result);
                }
                continue;
            }

            // Handle video generation tasks (existing logic)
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
                                const localPath = await downloadProjectVideo(resultUrl, projectId, task.panelId);
                                if (localPath) {
                                    videoUrlToSave = localPath;
                                } else {
                                    console.warn(`[TaskPoll] Failed to download video, falling back to remote URL`);
                                }
                            }

                            // Update videoUrl (Critical)
                            const aiVideoUrl = videoUrlToSave;

                            // Perform audio mixing
                            const mixedVideoUrl = await mixVideoForPanel(projectId, task.panelId, videoUrlToSave);

                            // Update panel with both URLs
                            await prisma.panel.update({
                                where: { id: task.panelId },
                                data: {
                                    videoUrl: mixedVideoUrl,
                                    aiVideoUrl: aiVideoUrl
                                },
                            });
                            console.log(`[TaskPoll] Panel ${task.panelId} updated with videoUrl: ${mixedVideoUrl}, aiVideoUrl: ${aiVideoUrl}`);

                            // Update resultUrl in results for websocket emit to be the FINAL mixed video
                            resultUrl = mixedVideoUrl;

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
