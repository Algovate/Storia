import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, notFoundResponse, getRouteParams } from "@/lib/api/utils";
import { requireEpisodeOwnership } from "@/lib/auth/utils";

// GET /api/episodes/[id]/items - list items under an episode
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: episodeId } = await getRouteParams(params);

        // Check ownership
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof NextResponse) return authResult;

        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: { items: true },
        });
        if (!episode) {
            return notFoundResponse("Episode");
        }
        return successResponse(episode.items);
    } catch (error) {
        return handleApiError(error, "fetch episode items");
    }
}

// POST /api/episodes/[id]/items - create an item for the episode
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: episodeId } = await getRouteParams(params);

        // Check ownership
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof NextResponse) return authResult;

        const body = await request.json();
        const { name, description, category, imageUrl, seriesItemId } = body;

        if (!name || typeof name !== "string" || !name.trim()) {
            return successResponse({ error: "请输入物品名称" }, 400);
        }

        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }

        const item = await prisma.episodeItem.create({
            data: {
                episodeId,
                name: name.trim(),
                description: description || null,
                category: category || null,
                imageUrl: imageUrl || null,
                seriesItemId: seriesItemId || null,
            },
        });

        return successResponse(item, 201);
    } catch (error) {
        return handleApiError(error, "create episode item");
    }
}
