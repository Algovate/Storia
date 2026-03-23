import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, notFoundResponse, successResponse, noContentResponse, errorResponse, getRouteParams } from "@/lib/api/utils";
import { requireSeriesOwnership } from "@/lib/auth/utils";
import { updateSeriesLocationSchema } from "@/lib/schemas/seriesSchemas";

// GET /api/series/[id]/locations/[locationId] - get series location with usage info
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; locationId: string }> }
) {
    try {
        const { id: seriesId, locationId } = await getRouteParams(params);
        
        // Check ownership
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof NextResponse) return authResult;

        const location = await prisma.seriesLocation.findFirst({
            where: { id: locationId, seriesId },
        });
        if (!location) {
            return notFoundResponse("Series location");
        }

        // Get usage info: which scenes (episodes) use this location
        // Query through episodeLocation.seriesLocationId since Scene no longer has seriesLocationId
        const usages = await prisma.scene.findMany({
            where: {
                episodeLocation: {
                    seriesLocationId: locationId,
                },
            },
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
            ...location,
            usages: usages.map((s) => ({
                sceneId: s.id,
                sceneName: s.name,
                episodeId: s.story.episode.id,
                episodeName: s.story.episode.name,
                episodeNumber: s.story.episode.episodeNumber,
            })),
            usageCount: usages.length,
        });
    } catch (error) {
        return handleApiError(error, "get series location");
    }
}


// PATCH /api/series/[id]/locations/[locationId] - update a series location
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; locationId: string }> }
) {
    try {
        const { id: seriesId, locationId } = await getRouteParams(params);

        // Check ownership
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof NextResponse) return authResult;

        const body = await request.json();
        const data = updateSeriesLocationSchema.parse(body);

        const location = await prisma.seriesLocation.findFirst({
            where: { id: locationId, seriesId: seriesId },
        });
        if (!location) {
            return notFoundResponse("Series location");
        }

        const imageUrlChanged = data.imageUrl !== undefined && data.imageUrl !== location.imageUrl;
        const shouldClearThumbnail = imageUrlChanged && data.thumbnailUrl === undefined;
        const thumbnailUrl = shouldClearThumbnail ? null : data.thumbnailUrl ?? undefined;

        const updated = await prisma.seriesLocation.update({
            where: { id: locationId },
            data: {
                name: data.name ?? undefined,
                description: data.description,
                setting: data.setting,
                mood: data.mood,
                imageUrl: data.imageUrl ?? undefined,
                thumbnailUrl,
            },
        });

        return successResponse(updated);
    } catch (error) {
        return handleApiError(error, "update series location");
    }
}

// DELETE /api/series/[id]/locations/[locationId] - delete a series location
export async function DELETE(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; locationId: string }> }
) {
    try {
        const { id: seriesId, locationId } = await getRouteParams(params);

        // Check ownership
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof NextResponse) return authResult;

        const location = await prisma.seriesLocation.findFirst({
            where: { id: locationId, seriesId },
        });
        if (!location) {
            return notFoundResponse("Series location");
        }

        // Block delete if any scenes reference this series location
        // Query through episodeLocation.seriesLocationId since Scene no longer has seriesLocationId
        const linkedCount = await prisma.scene.count({
            where: {
                episodeLocation: {
                    seriesLocationId: locationId,
                },
            },
        });
        if (linkedCount > 0) {
            return errorResponse("Series location is referenced by existing episodes", 400);
        }

        await prisma.seriesLocation.delete({ where: { id: locationId } });
        return noContentResponse();
    } catch (error) {
        return handleApiError(error, "delete series location");
    }
}
