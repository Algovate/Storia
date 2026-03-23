import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, notFoundResponse, getRouteParams } from "@/lib/api/utils";
import { requireEpisodeOwnership } from "@/lib/auth/utils";

// GET /api/episodes/[id]/items/[itemId] - get episode item
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; itemId: string }> }
) {
    try {
        const { id: episodeId, itemId } = await getRouteParams(params);
        
        // Check ownership
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof NextResponse) return authResult;

        const item = await prisma.episodeItem.findFirst({
            where: { id: itemId, episodeId },
            include: {
                seriesItem: true,
            },
        });
        if (!item) {
            return notFoundResponse("Episode item");
        }
        return successResponse(item);
    } catch (error) {
        return handleApiError(error, "get episode item");
    }
}

// PATCH /api/episodes/[id]/items/[itemId] - update episode item
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; itemId: string }> }
) {
    try {
        const { id: episodeId, itemId } = await getRouteParams(params);

        // Check ownership
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof NextResponse) return authResult;

        const body = await request.json();
        const { name, description, category, imageUrl, thumbnailUrl } = body;

        const item = await prisma.episodeItem.findFirst({
            where: { id: itemId, episodeId },
        });
        if (!item) {
            return notFoundResponse("Episode item");
        }

        const updateData: {
            name?: string;
            description?: string | null;
            category?: string | null;
            imageUrl?: string | null;
            thumbnailUrl?: string | null;
            isConfirmed?: boolean;
        } = {};

        if (name !== undefined) updateData.name = name;
        if (description !== undefined) updateData.description = description;
        if (category !== undefined) updateData.category = category;
        if (imageUrl !== undefined) updateData.imageUrl = imageUrl;
        if (thumbnailUrl !== undefined) updateData.thumbnailUrl = thumbnailUrl;
        if (body.isConfirmed !== undefined) updateData.isConfirmed = body.isConfirmed;

        const updated = await prisma.episodeItem.update({
            where: { id: itemId },
            data: updateData,
        });

        return successResponse(updated);
    } catch (error) {
        return handleApiError(error, "update episode item");
    }
}

// DELETE /api/episodes/[id]/items/[itemId] - delete episode item
export async function DELETE(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; itemId: string }> }
) {
    try {
        const { id: episodeId, itemId } = await getRouteParams(params);

        // Check ownership
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof NextResponse) return authResult;

        const item = await prisma.episodeItem.findFirst({
            where: { id: itemId, episodeId },
        });
        if (!item) {
            return notFoundResponse("Episode item");
        }

        // Check if item is referenced by panels or scenes with details
        const referencingPanels = await prisma.panel.findMany({
            where: { items: { some: { id: itemId } } },
            select: { id: true, order: true },
        });
        const referencingScenes = await prisma.scene.findMany({
            where: { items: { some: { id: itemId } } },
            select: { id: true, name: true, order: true },
        });

        if (referencingPanels.length > 0 || referencingScenes.length > 0) {
            const references = [];
            if (referencingScenes.length > 0) {
                references.push(`${referencingScenes.length} 个场景 (${referencingScenes.map(s => s.name || `场景 ${s.order + 1}`).slice(0, 3).join('、')}${referencingScenes.length > 3 ? ' 等' : ''})`);
            }
            if (referencingPanels.length > 0) {
                references.push(`${referencingPanels.length} 个分镜`);
            }

            return handleApiError(
                new Error(`Item is referenced by ${references.join(' 和 ')}`),
                "delete episode item"
            );
        }

        await prisma.episodeItem.delete({ where: { id: itemId } });
        return successResponse({ message: "Episode item deleted successfully" });
    } catch (error) {
        return handleApiError(error, "delete episode item");
    }
}
