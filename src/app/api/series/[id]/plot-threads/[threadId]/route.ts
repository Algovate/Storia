import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, notFoundResponse, successResponse, noContentResponse } from "@/lib/api/utils";
import { z } from "zod";

const updatePlotThreadSchema = z.object({
    name: z.string().min(1).max(100).optional(),
    description: z.string().max(500).optional().nullable(),
    threadType: z.enum(["main", "sub", "character", "mystery"]).optional(),
    status: z.enum(["setup", "developing", "climax", "resolved", "abandoned"]).optional(),
    priority: z.number().int().min(0).max(100).optional(),
    notes: z.string().max(1000).optional().nullable(),
});

// GET /api/series/[id]/plot-threads/[threadId] - Get single plot thread with episodes
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; threadId: string }> }
) {
    const { id: seriesId, threadId } = await params;
    try {
        const plotThread = await prisma.plotThread.findFirst({
            where: { id: threadId, seriesId },
            include: {
                episodes: {
                    include: {
                        // Include episode basic info for display
                    },
                },
            },
        });

        if (!plotThread) {
            return notFoundResponse("PlotThread");
        }

        // Fetch episode info for linked episodes
        const episodeIds = plotThread.episodes.map(e => e.episodeId);
        const episodes = await prisma.episode.findMany({
            where: { id: { in: episodeIds } },
            select: { id: true, name: true, episodeNumber: true },
        });
        const episodeMap = new Map(episodes.map(p => [p.id, p]));

        const enrichedEpisodes = plotThread.episodes.map(ep => ({
            ...ep,
            episode: episodeMap.get(ep.episodeId) || null,
        }));

        return successResponse({
            ...plotThread,
            episodes: enrichedEpisodes,
        });
    } catch (error) {
        return handleApiError(error, "fetch plot thread");
    }
}

// PATCH /api/series/[id]/plot-threads/[threadId] - Update plot thread
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; threadId: string }> }
) {
    const { id: seriesId, threadId } = await params;
    try {
        const existing = await prisma.plotThread.findFirst({
            where: { id: threadId, seriesId },
        });
        if (!existing) {
            return notFoundResponse("PlotThread");
        }

        const body = await request.json();
        const data = updatePlotThreadSchema.parse(body);

        const updated = await prisma.plotThread.update({
            where: { id: threadId },
            data: {
                name: data.name ?? undefined,
                description: data.description,
                threadType: data.threadType ?? undefined,
                status: data.status ?? undefined,
                priority: data.priority ?? undefined,
                notes: data.notes,
            },
            include: {
                episodes: true,
            },
        });

        return successResponse(updated);
    } catch (error) {
        return handleApiError(error, "update plot thread");
    }
}

// DELETE /api/series/[id]/plot-threads/[threadId] - Delete plot thread
export async function DELETE(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; threadId: string }> }
) {
    const { id: seriesId, threadId } = await params;
    try {
        const existing = await prisma.plotThread.findFirst({
            where: { id: threadId, seriesId },
        });
        if (!existing) {
            return notFoundResponse("PlotThread");
        }

        await prisma.plotThread.delete({ where: { id: threadId } });
        return noContentResponse();
    } catch (error) {
        return handleApiError(error, "delete plot thread");
    }
}
