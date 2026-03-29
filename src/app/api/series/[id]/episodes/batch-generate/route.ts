import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, errorResponse } from "@/lib/api/utils";
import { z } from "zod";
import { AsyncTaskStatus, AsyncTaskType } from "@prisma/client";
import { generateBatchId } from "@/lib/tasks/handlers/batchUtils";
import { EPISODE_DEFAULTS } from "@/lib/schemas/episodeSchemas";

// Production steps that can be executed
type ProductionStep = "parse" | "panels" | "audio" | "video";

const batchGenerateSchema = z.object({
    episodeIds: z.array(z.string().min(1)).min(1, "At least one episode ID required"),
    steps: z.array(z.enum(["parse", "panels", "audio", "video"])).min(1, "At least one step required"),
    parallel: z.boolean().default(true),
});

interface EpisodeTask {
    episodeId: string;
    episodeName: string;
    tasks: Array<{ taskId: string; step: ProductionStep; status: string }>;
}

/**
 * POST /api/series/[id]/episodes/batch-generate
 * Batch generate production tasks for multiple episodes
 */
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: seriesId } = await params;
    try {
        // Verify series exists
        const series = await prisma.series.findUnique({
            where: { id: seriesId },
        });

        if (!series) {
            return errorResponse("Series not found", 404);
        }

        const body = await request.json();
        const data = batchGenerateSchema.parse(body);

        // Fetch all episodes with required fields
        const episodes = await prisma.episode.findMany({
            where: {
                id: { in: data.episodeIds },
                seriesId,
            },
            select: {
                id: true,
                name: true,
                story: true,
                narrationPreference: true,
                targetDuration: true,
                panelingStrategy: true,
                videoModel: true,
                panels: {
                    select: { id: true, action: true, imageUrl: true },
                    orderBy: { order: "asc" as const },
                },
            },
        });

        if (episodes.length === 0) {
            return errorResponse("No valid episodes found", 400);
        }

        // Generate batch ID for tracking
        const batchId = generateBatchId();

        const episodeTasks: EpisodeTask[] = [];

        for (const episode of episodes) {
            const tasks: EpisodeTask["tasks"] = [];

            for (const step of data.steps) {
                // Skip steps if prerequisites not met
                if (step === "panels" && !episode.story) {
                    continue; // Skip panels if no story
                }
                if (step === "audio" && episode.panels.length === 0) {
                    continue; // Skip audio if no panels
                }
                if (step === "video" && episode.panels.length === 0) {
                    continue; // Skip video if no panels
                }

                // Determine task type based on step
                let taskType: AsyncTaskType;
                let metadata = {};

                switch (step) {
                    case "parse":
                        taskType = AsyncTaskType.STORY_PARSING;
                        metadata = {
                            rawText: episode.story?.rawText || "",
                            narrationPreference: episode.narrationPreference || "auto",
                            panelingStrategy: episode.panelingStrategy || "shot_based",
                            targetDuration: episode.targetDuration || EPISODE_DEFAULTS.targetDuration,
                            batchId,
                            seriesId,
                        };
                        break;
                    case "panels":
                        taskType = AsyncTaskType.PANEL_GENERATION;
                        metadata = {
                            batchId,
                            seriesId,
                            skipConsistencyCheck: false,
                        };
                        break;
                    case "audio":
                        taskType = AsyncTaskType.AUDIO_GENERATION;
                        metadata = {
                            batchId,
                            seriesId,
                            panelIds: episode.panels.map(p => p.id),
                        };
                        break;
                    case "video":
                        taskType = AsyncTaskType.VIDEO_GENERATION;
                        metadata = {
                            batchId,
                            seriesId,
                            model: episode.videoModel || "local-ffmpeg",
                            panelIds: episode.panels.filter(p => p.imageUrl).map(p => p.id),
                        };
                        break;
                }

                // Create async task
                const task = await prisma.asyncTask.create({
                    data: {
                        episodeId: episode.id,
                        type: taskType,
                        status: AsyncTaskStatus.PENDING,
                        metadata: JSON.stringify(metadata),
                    },
                });

                tasks.push({
                    taskId: task.id,
                    step,
                    status: "pending",
                });
            }

            if (tasks.length > 0) {
                episodeTasks.push({
                    episodeId: episode.id,
                    episodeName: episode.name,
                    tasks,
                });
            }
        }

        const totalTasks = episodeTasks.reduce((sum, ep) => sum + ep.tasks.length, 0);

        return successResponse({
            batchId,
            seriesId,
            episodes: episodeTasks,
            summary: {
                episodeCount: episodeTasks.length,
                totalTasks,
                steps: data.steps,
                parallel: data.parallel,
            },
        }, 201);
    } catch (error) {
        return handleApiError(error, "batch generate");
    }
}

/**
 * GET /api/series/[id]/episodes/batch-generate
 * Get batch production status
 */
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: seriesId } = await params;
    try {
        const url = new URL(request.url);
        const batchId = url.searchParams.get("batchId");

        if (!batchId) {
            return errorResponse("batchId is required", 400);
        }

        // Find all tasks with this batchId
        const tasks = await prisma.asyncTask.findMany({
            where: {
                episode: { seriesId },
                metadata: { contains: batchId },
            },
            include: {
                episode: {
                    select: { id: true, name: true },
                },
            },
            orderBy: { createdAt: "asc" },
        });

        // Group by episode
        const episodeMap = new Map<string, {
            episodeId: string;
            episodeName: string;
            tasks: Array<{
                taskId: string;
                type: string;
                status: string;
                error?: string;
            }>;
        }>();

        for (const task of tasks) {
            if (!episodeMap.has(task.episodeId)) {
                episodeMap.set(task.episodeId, {
                    episodeId: task.episodeId,
                    episodeName: task.episode?.name || "Unknown",
                    tasks: [],
                });
            }

            episodeMap.get(task.episodeId)!.tasks.push({
                taskId: task.id,
                type: task.type,
                status: task.status,
                error: task.error || undefined,
            });
        }

        const episodes = Array.from(episodeMap.values());

        // Calculate summary
        const allTasks = episodes.flatMap(ep => ep.tasks);
        const completed = allTasks.filter(t => t.status === "SUCCEEDED").length;
        const failed = allTasks.filter(t => t.status === "FAILED").length;
        const pending = allTasks.filter(t => t.status === "PENDING" || t.status === "RUNNING").length;

        return successResponse({
            batchId,
            episodes,
            summary: {
                total: allTasks.length,
                completed,
                failed,
                pending,
                progress: allTasks.length > 0 ? Math.round((completed / allTasks.length) * 100) : 0,
            },
        });
    } catch (error) {
        return handleApiError(error, "get batch status");
    }
}
