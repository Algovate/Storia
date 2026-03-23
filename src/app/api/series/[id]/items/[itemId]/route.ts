import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, notFoundResponse, successResponse, noContentResponse, errorResponse, getRouteParams } from "@/lib/api/utils";
import { requireSeriesOwnership } from "@/lib/auth/utils";
import { updateSeriesItemSchema } from "@/lib/schemas/seriesSchemas";

// GET /api/series/[id]/items/[itemId] - get series item with usage info
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; itemId: string }> }
) {
    try {
        const { id: seriesId, itemId } = await getRouteParams(params);
        
        // Check ownership
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof NextResponse) return authResult;

        const item = await prisma.seriesItem.findFirst({
            where: { id: itemId, seriesId },
        });
        if (!item) {
            return notFoundResponse("Series item");
        }

        // Get usage info: which panels and scenes use this item
        const panelUsages = await prisma.panel.findMany({
            where: { seriesItemId: itemId },
            select: {
                id: true,
                order: true,
                episodeId: true,
                episode: {
                    select: {
                        id: true,
                        name: true,
                        episodeNumber: true,
                    },
                },
            },
        });

        const sceneUsages = await prisma.scene.findMany({
            where: { seriesItemId: itemId },
            select: {
                id: true,
                name: true,
                storyId: true,
                story: {
                    select: {
                        episode: {
                            select: {
                                id: true,
                                name: true,
                                episodeNumber: true,
                            },
                        },
                    },
                },
            },
        });

        return successResponse({
            ...item,
            usages: {
                panels: panelUsages.map((p) => ({
                    panelId: p.id,
                    panelOrder: p.order,
                    episodeId: p.episode.id,
                    episodeName: p.episode.name,
                    episodeNumber: p.episode.episodeNumber,
                })),
                scenes: sceneUsages.map((s) => ({
                    sceneId: s.id,
                    sceneName: s.name,
                    episodeId: s.story.episode.id,
                    episodeName: s.story.episode.name,
                    episodeNumber: s.story.episode.episodeNumber,
                })),
            },
            usageCount: panelUsages.length + sceneUsages.length,
        });
    } catch (error) {
        return handleApiError(error, "get series item");
    }
}


// PATCH /api/series/[id]/items/[itemId] - update a series item
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; itemId: string }> }
) {
    try {
        const { id: seriesId, itemId } = await getRouteParams(params);

        // Check ownership
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof NextResponse) return authResult;

        const body = await request.json();
        const data = updateSeriesItemSchema.parse(body);

        const item = await prisma.seriesItem.findFirst({
            where: { id: itemId, seriesId },
        });
        if (!item) {
            return notFoundResponse("Series item");
        }

        const imageUrlChanged = data.imageUrl !== undefined && data.imageUrl !== item.imageUrl;
        const shouldClearThumbnail = imageUrlChanged && data.thumbnailUrl === undefined;
        const thumbnailUrl = shouldClearThumbnail ? null : data.thumbnailUrl ?? undefined;

        const updated = await prisma.seriesItem.update({
            where: { id: itemId },
            data: {
                name: data.name ?? undefined,
                description: data.description,
                category: data.category,
                imageUrl: data.imageUrl ?? undefined,
                thumbnailUrl,
            },
        });

        return successResponse(updated);
    } catch (error) {
        return handleApiError(error, "update series item");
    }
}

// DELETE /api/series/[id]/items/[itemId] - delete a series item
export async function DELETE(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; itemId: string }> }
) {
    try {
        const { id: seriesId, itemId } = await getRouteParams(params);

        // Check ownership
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof NextResponse) return authResult;

        const item = await prisma.seriesItem.findFirst({
            where: { id: itemId, seriesId },
        });
        if (!item) {
            return notFoundResponse("Series item");
        }

        // Block delete if any panels or scenes reference this series item
        const panelCount = await prisma.panel.count({
            where: { seriesItemId: itemId },
        });
        const sceneCount = await prisma.scene.count({
            where: { seriesItemId: itemId },
        });
        const episodeItemCount = await prisma.episodeItem.count({
            where: { seriesItemId: itemId },
        });
        
        if (panelCount > 0 || sceneCount > 0 || episodeItemCount > 0) {
            return errorResponse("Series item is referenced by existing episodes, panels, or scenes", 400);
        }

        await prisma.seriesItem.delete({ where: { id: itemId } });
        return noContentResponse();
    } catch (error) {
        return handleApiError(error, "delete series item");
    }
}
