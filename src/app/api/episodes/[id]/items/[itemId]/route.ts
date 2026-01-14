import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { handleApiError, successResponse, notFoundResponse, getRouteParams } from "@/lib/apiUtils";

// GET /api/episodes/[id]/items/[itemId] - get episode item
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; itemId: string }> }
) {
    try {
        const { id: episodeId, itemId } = await getRouteParams(params);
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
        const item = await prisma.episodeItem.findFirst({
            where: { id: itemId, episodeId },
        });
        if (!item) {
            return notFoundResponse("Episode item");
        }

        // Check if item is referenced by panels or scenes
        // Check if item is referenced by panels or scenes
        const panelCount = await prisma.panel.count({
            where: { items: { some: { id: itemId } } },
        });
        const sceneCount = await prisma.scene.count({
            where: { items: { some: { id: itemId } } },
        });

        if (panelCount > 0 || sceneCount > 0) {
            return handleApiError(
                new Error("Item is referenced by panels or scenes"),
                "delete episode item"
            );
        }

        await prisma.episodeItem.delete({ where: { id: itemId } });
        return successResponse({ message: "Episode item deleted successfully" });
    } catch (error) {
        return handleApiError(error, "delete episode item");
    }
}
