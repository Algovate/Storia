import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, errorResponse } from "@/lib/api/utils";
import { z } from "zod";
import { AsyncTaskStatus } from "@prisma/client";
import path from "path";

const collectionExportSchema = z.object({
    episodeIds: z.array(z.string().min(1)).min(1, "At least one episode required"),
    introVideoUrl: z.string().url().optional(),
    outroVideoUrl: z.string().url().optional(),
    bgmUrl: z.string().url().optional(),
    bgmVolume: z.number().min(0).max(1).default(0.3),
});

interface CollectionExportMetadata {
    seriesId: string;
    episodeIds: string[];
    introVideoUrl?: string;
    outroVideoUrl?: string;
    bgmUrl?: string;
    bgmVolume: number;
    outputPath: string;
}

/**
 * POST /api/series/[id]/export/collection
 * Create a collection export task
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
            select: { id: true, name: true },
        });

        if (!series) {
            return errorResponse("Series not found", 404);
        }

        const body = await request.json();
        const data = collectionExportSchema.parse(body);

        // Verify all episodes exist and belong to this series
        const episodes = await prisma.episode.findMany({
            where: {
                id: { in: data.episodeIds },
                seriesId,
            },
            select: {
                id: true,
                name: true,
                fullMovieUrl: true,
                episodeNumber: true,
            },
            orderBy: { episodeNumber: "asc" },
        });

        if (episodes.length !== data.episodeIds.length) {
            return errorResponse("Some episodes not found or don't belong to this series", 400);
        }

        // Check all episodes have videos
        const episodesWithoutVideo = episodes.filter(ep => !ep.fullMovieUrl);
        if (episodesWithoutVideo.length > 0) {
            return errorResponse(
                `Episodes without video: ${episodesWithoutVideo.map(ep => ep.name).join(", ")}`,
                400
            );
        }

        // Generate output path
        const timestamp = Date.now();
        const sanitizedName = series.name.replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, "_");
        const outputFileName = `collection_${sanitizedName}_${timestamp}.mp4`;
        const outputPath = path.join(process.cwd(), "public", "collections", outputFileName);

        // Create async task for collection export - use first episode as context
        const firstEpisodeId = episodes[0].id;
        const metadata: CollectionExportMetadata = {
            seriesId,
            episodeIds: data.episodeIds,
            introVideoUrl: data.introVideoUrl,
            outroVideoUrl: data.outroVideoUrl,
            bgmUrl: data.bgmUrl,
            bgmVolume: data.bgmVolume,
            outputPath,
        };

        const task = await prisma.asyncTask.create({
            data: {
                episodeId: firstEpisodeId,
                type: "VIDEO_STITCH",
                status: "PENDING",
                metadata: JSON.stringify(metadata),
            },
        });

        return successResponse({
            taskId: task.id,
            status: "pending",
            episodeCount: episodes.length,
            message: `Collection export started for ${episodes.length} episodes`,
        }, 201);
    } catch (error) {
        return handleApiError(error, "create collection export");
    }
}

/**
 * GET /api/series/[id]/export/collection
 * Get collection export status or list recent exports
 */
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: seriesId } = await params;
    try {
        const url = new URL(request.url);
        const taskId = url.searchParams.get("taskId");

        if (taskId) {
            // Get specific task status
            const task = await prisma.asyncTask.findUnique({
                where: { id: taskId },
            });

            if (!task) {
                return errorResponse("Task not found", 404);
            }

            const metadata = task.metadata ? JSON.parse(task.metadata) : {};

            // Check if output file exists and is accessible
            let downloadUrl: string | null = null;
            if (task.status === AsyncTaskStatus.SUCCEEDED && metadata.outputPath) {
                // Convert local path to download URL
                const outputFileName = path.basename(metadata.outputPath);
                downloadUrl = `/collections/${outputFileName}`;
            }

            return successResponse({
                taskId: task.id,
                status: task.status.toLowerCase(),
                progress: task.progress || 0,
                error: task.error,
                downloadUrl,
                createdAt: task.createdAt,
                updatedAt: task.updatedAt,
            });
        }

        // List recent collection export tasks for this series
        const tasks = await prisma.asyncTask.findMany({
            where: {
                type: "VIDEO_STITCH",
                metadata: { contains: seriesId },
            },
            orderBy: { createdAt: "desc" },
            take: 10,
        });

        const exports = tasks.map(task => {
            const metadata = task.metadata ? JSON.parse(task.metadata) : {};
            return {
                taskId: task.id,
                status: task.status.toLowerCase(),
                episodeCount: metadata.episodeIds?.length || 0,
                createdAt: task.createdAt,
                updatedAt: task.updatedAt,
            };
        });

        return successResponse({ exports });
    } catch (error) {
        return handleApiError(error, "get collection export status");
    }
}
