import type { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, notFoundResponse, getRouteParams } from "@/lib/api/utils";

// PATCH /api/episodes/[id]/locations/[locationId] - update episode location
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; locationId: string }> }
) {
    try {
        const { id: episodeId, locationId } = await getRouteParams(params);
        const body = await request.json();

        // Verify that the location belongs to the specified episode
        const location = await prisma.episodeLocation.findFirst({
            where: { id: locationId, episodeId },
        });
        if (!location) {
            return notFoundResponse("Episode location");
        }

        const updated = await prisma.episodeLocation.update({
            where: { id: locationId },
            data: body,
        });

        return successResponse(updated);
    } catch (error) {
        return handleApiError(error, "update episode location");
    }
}

// DELETE /api/episodes/[id]/locations/[locationId] - delete episode location
export async function DELETE(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; locationId: string }> }
) {
    try {
        const { id: episodeId, locationId } = await getRouteParams(params);

        // Verify that the location belongs to the specified episode
        const location = await prisma.episodeLocation.findFirst({
            where: { id: locationId, episodeId },
        });
        if (!location) {
            return notFoundResponse("Episode location");
        }

        // Check if location is referenced by scenes
        // Note: Only check episodeLocationId, not seriesLocationId
        // seriesLocationId references SeriesLocation, not EpisodeLocation
        const referencingScenes = await prisma.scene.findMany({
            where: {
                episodeLocationId: locationId
            },
            select: { id: true, name: true, order: true },
        });

        if (referencingScenes.length > 0) {
            const sceneNames = referencingScenes
                .map(s => s.name || `场景 ${s.order + 1}`)
                .slice(0, 3)
                .join('、');
            const moreText = referencingScenes.length > 3 ? ' 等' : '';

            return handleApiError(
                new Error(`Location is referenced by ${referencingScenes.length} 个场景 (${sceneNames}${moreText})`),
                "delete episode location"
            );
        }

        await prisma.episodeLocation.delete({
            where: { id: locationId },
        });
        return successResponse({ message: "Episode location deleted successfully" });
    } catch (error) {
        return handleApiError(error, "delete episode location");
    }
}
