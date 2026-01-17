import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, notFoundResponse, errorResponse, noContentResponse } from "@/lib/api/utils";
import { z } from "zod";

const linkThreadSchema = z.object({
    threadId: z.string().min(1),
    touchType: z.enum(["setup", "advance", "payoff", "reference"]),
    significance: z.enum(["minor", "moderate", "major"]).optional(),
    notes: z.string().max(500).optional().nullable(),
});

// GET /api/episodes/[id]/plot-threads - Get all plot threads linked to this episode
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: episodeId } = await params;
    try {
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            select: { id: true, seriesId: true },
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }

        if (!episode.seriesId) {
            // Episode not linked to series - return empty
            return successResponse({ linked: [], available: [] });
        }

        // Get all plot threads for this series
        const allThreads = await prisma.plotThread.findMany({
            where: { seriesId: episode.seriesId },
            orderBy: [{ priority: "desc" }, { createdAt: "asc" }],
        });

        // Get linked threads for this episode
        const links = await prisma.plotThreadEpisode.findMany({
            where: { episodeId },
        });

        const linkedThreadIds = new Set(links.map((l) => l.plotThreadId));

        // Build response
        const linked = allThreads
            .filter((t) => linkedThreadIds.has(t.id))
            .map((t) => {
                const link = links.find((l) => l.plotThreadId === t.id);
                return {
                    ...t,
                    link: link
                        ? {
                            id: link.id,
                            touchType: link.touchType,
                            significance: link.significance,
                            notes: link.notes,
                        }
                        : null,
                };
            });

        const available = allThreads.filter((t) => !linkedThreadIds.has(t.id));

        return successResponse({ linked, available });
    } catch (error) {
        return handleApiError(error, "fetch episode plot threads");
    }
}

// POST /api/episodes/[id]/plot-threads - Link a plot thread to this episode
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: episodeId } = await params;
    try {
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            select: { id: true, seriesId: true },
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }

        if (!episode.seriesId) {
            return errorResponse("Episode is not linked to a series", 400);
        }

        const body = await request.json();
        const data = linkThreadSchema.parse(body);

        // Verify thread belongs to same series
        const thread = await prisma.plotThread.findFirst({
            where: { id: data.threadId, seriesId: episode.seriesId },
        });

        if (!thread) {
            return errorResponse("Plot thread not found in this series", 404);
        }

        // Check if already linked
        const existing = await prisma.plotThreadEpisode.findUnique({
            where: {
                plotThreadId_episodeId: {
                    plotThreadId: data.threadId,
                    episodeId,
                },
            },
        });

        if (existing) {
            // Update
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

        // Create link
        const link = await prisma.plotThreadEpisode.create({
            data: {
                plotThreadId: data.threadId,
                episodeId,
                touchType: data.touchType,
                significance: data.significance,
                notes: data.notes,
            },
        });

        return successResponse(link, 201);
    } catch (error) {
        return handleApiError(error, "link plot thread to episode");
    }
}

// DELETE /api/episodes/[id]/plot-threads - Unlink a plot thread
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: episodeId } = await params;
    try {
        const url = new URL(request.url);
        const threadId = url.searchParams.get("threadId");

        if (!threadId) {
            return errorResponse("threadId query parameter is required", 400);
        }

        const link = await prisma.plotThreadEpisode.findUnique({
            where: {
                plotThreadId_episodeId: {
                    plotThreadId: threadId,
                    episodeId,
                },
            },
        });

        if (!link) {
            return notFoundResponse("PlotThreadEpisode link");
        }

        await prisma.plotThreadEpisode.delete({ where: { id: link.id } });
        return noContentResponse();
    } catch (error) {
        return handleApiError(error, "unlink plot thread from episode");
    }
}
