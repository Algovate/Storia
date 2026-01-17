import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, notFoundResponse, successResponse, noContentResponse, errorResponse } from "@/lib/api/utils";
import { z } from "zod";

const linkEpisodeSchema = z.object({
    episodeId: z.string().min(1),
    touchType: z.enum(["setup", "advance", "payoff", "reference"]),
    significance: z.enum(["minor", "moderate", "major"]).optional(),
    notes: z.string().max(500).optional().nullable(),
});

// GET /api/series/[id]/plot-threads/[threadId]/episodes - Get all linked episodes
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; threadId: string }> }
) {
    const { id: seriesId, threadId } = await params;
    try {
        const plotThread = await prisma.plotThread.findFirst({
            where: { id: threadId, seriesId },
        });
        if (!plotThread) {
            return notFoundResponse("PlotThread");
        }

        const links = await prisma.plotThreadEpisode.findMany({
            where: { plotThreadId: threadId },
            orderBy: { createdAt: "asc" },
        });

        // Enrich with episode info
        const episodeIds = links.map(l => l.episodeId);
        const episodes = await prisma.episode.findMany({
            where: { id: { in: episodeIds } },
            select: { id: true, name: true, episodeNumber: true, seasonNumber: true },
        });
        const episodeMap = new Map(episodes.map(p => [p.id, p]));

        const enrichedLinks = links.map(link => ({
            ...link,
            episode: episodeMap.get(link.episodeId) || null,
        }));

        return successResponse(enrichedLinks);
    } catch (error) {
        return handleApiError(error, "fetch plot thread episodes");
    }
}

// POST /api/series/[id]/plot-threads/[threadId]/episodes - Link episode to plot thread
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; threadId: string }> }
) {
    const { id: seriesId, threadId } = await params;
    try {
        const plotThread = await prisma.plotThread.findFirst({
            where: { id: threadId, seriesId },
        });
        if (!plotThread) {
            return notFoundResponse("PlotThread");
        }

        const body = await request.json();
        const data = linkEpisodeSchema.parse(body);

        // Verify episode exists and belongs to this series
        const episode = await prisma.episode.findUnique({
            where: { id: data.episodeId },
        });
        if (!episode) {
            return errorResponse("Episode not found", 404);
        }
        if (episode.seriesId !== seriesId) {
            return errorResponse("Episode does not belong to this series", 400);
        }

        // Check if link already exists
        const existing = await prisma.plotThreadEpisode.findUnique({
            where: {
                plotThreadId_episodeId: {
                    plotThreadId: threadId,
                    episodeId: data.episodeId, // Using data.episodeId as source
                },
            },
        });

        if (existing) {
            // Update existing link
            const updated = await prisma.plotThreadEpisode.update({
                where: { id: existing.id },
                data: {
                    touchType: data.touchType,
                    significance: data.significance,
                    notes: data.notes,
                },
            });
            return successResponse(updated);
        }

        // Create new link
        const link = await prisma.plotThreadEpisode.create({
            data: {
                plotThreadId: threadId,
                episodeId: data.episodeId,
                touchType: data.touchType,
                significance: data.significance,
                notes: data.notes,
            },
        });

        return successResponse(link, 201);
    } catch (error) {
        return handleApiError(error, "link episode to plot thread");
    }
}

// DELETE /api/series/[id]/plot-threads/[threadId]/episodes - Unlink all or specific episode
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; threadId: string }> }
) {
    const { id: seriesId, threadId } = await params;
    try {
        const plotThread = await prisma.plotThread.findFirst({
            where: { id: threadId, seriesId },
        });
        if (!plotThread) {
            return notFoundResponse("PlotThread");
        }

        // Get episodeId from query params
        const url = new URL(request.url);
        const episodeId = url.searchParams.get("episodeId");

        if (!episodeId) {
            return errorResponse("episodeId query parameter is required", 400);
        }

        const existing = await prisma.plotThreadEpisode.findUnique({
            where: {
                plotThreadId_episodeId: {
                    plotThreadId: threadId,
                    episodeId: episodeId,
                },
            },
        });

        if (!existing) {
            return notFoundResponse("PlotThreadEpisode link");
        }

        await prisma.plotThreadEpisode.delete({ where: { id: existing.id } });
        return noContentResponse();
    } catch (error) {
        return handleApiError(error, "unlink episode from plot thread");
    }
}
