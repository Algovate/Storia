import prisma from "@/lib/infra/db";
import { AsyncTaskType } from "@prisma/client";
import { handleApiError, successResponse } from "@/lib/api/utils";
import { getAppConfig } from "@/lib/config/server";

// POST /api/episodes/generate-thumbnails - Generate thumbnails for episodes without one
export async function POST(req: Request) {
    try {
        const episodesWithoutThumbnails = await prisma.episode.findMany({
            where: { thumbnailUrl: null },
        });

        const episodeIds = episodesWithoutThumbnails.map((p) => p.id);
        const existingTasks = await prisma.asyncTask.findMany({
            where: {
                episodeId: { in: episodeIds },
                type: AsyncTaskType.THUMBNAIL_GENERATION,
                status: { in: ["PENDING", "RUNNING"] },
            },
            select: { episodeId: true },
        });

        const existingEpisodeIds = new Set(existingTasks.map((t) => t.episodeId));
        const createdTasks = [];
        const skippedEpisodes = [];

        for (const episode of episodesWithoutThumbnails) {
            if (existingEpisodeIds.has(episode.id)) {
                skippedEpisodes.push({
                    episodeId: episode.id,
                    episodeName: episode.name,
                    reason: "Task already pending",
                });
                continue;
            }

            const task = await prisma.asyncTask.create({
                data: {
                    episodeId: episode.id,
                    type: AsyncTaskType.THUMBNAIL_GENERATION,
                    status: "PENDING",
                    metadata: JSON.stringify({ source: "batch" }),
                },
            });

            createdTasks.push({
                episodeId: episode.id,
                episodeName: episode.name,
                taskId: task.id,
            });
        }

        const protocol = req.headers.get("x-forwarded-proto") || "http";
        const host = req.headers.get("host") || (() => {
            const appConfig = getAppConfig();
            if (!appConfig?.server?.hostname) return null;
            return `${appConfig.server.hostname}:${appConfig.server.port}`;
        })();

        if (host) {
            for (const task of createdTasks) {
                const url = `${protocol}://${host}/api/episodes/${task.episodeId}/tasks`;
                fetch(url, { method: "POST" }).catch((error) => {
                    console.error(`[Thumbnail Task] Failed to trigger worker for episode ${task.episodeId}:`, error);
                });
            }
        } else {
            console.warn("[Thumbnail Task] Missing host header and no config fallback; tasks remain queued without trigger");
        }

        return successResponse({
            message: `Queued ${createdTasks.length} thumbnail tasks`,
            totalEpisodes: episodesWithoutThumbnails.length,
            queued: createdTasks.length,
            skipped: skippedEpisodes.length,
            tasks: createdTasks,
            skippedEpisodes,
            triggerHost: host || null,
        }, 202);
    } catch (error) {
        return handleApiError(error, "generate thumbnails");
    }
}

// GET /api/episodes/generate-thumbnails - Get statistics about episodes without thumbnails
export async function GET() {
    try {
        const episodesWithoutThumbnails = await prisma.episode.findMany({
            where: { thumbnailUrl: null },
            include: {
                _count: {
                    select: {
                        panels: { where: { imageUrl: { not: null }, status: "APPROVED" } },
                    },
                },
            },
        });

        const episodesWithPanels = episodesWithoutThumbnails.filter((p: { _count: { panels: number } }) => p._count.panels > 0);

        return successResponse({
            totalEpisodesWithoutThumbnails: episodesWithoutThumbnails.length,
            episodesWithApprovedPanels: episodesWithPanels.length,
            episodesWithoutPanels: episodesWithoutThumbnails.length - episodesWithPanels.length,
            episodes: episodesWithoutThumbnails.map((p: { id: string; name: string; _count: { panels: number } }) => ({
                id: p.id,
                name: p.name,
                hasApprovedPanels: p._count.panels > 0,
                approvedPanelsCount: p._count.panels,
            })),
        });
    } catch (error) {
        return handleApiError(error, "fetch episodes without thumbnails");
    }
}
