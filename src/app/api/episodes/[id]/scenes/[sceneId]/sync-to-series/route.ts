import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, notFoundResponse, successResponse, errorResponse } from "@/lib/api/utils";

// POST /api/episodes/[id]/scenes/[sceneId]/sync-to-series
// Updates the linked series location with this episode scene's data
export async function POST(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; sceneId: string }> }
) {
    const { id: episodeId, sceneId } = await params;
    try {
        // Get the scene with its episode location and referenceImage
        const scene = await prisma.scene.findFirst({
            where: { id: sceneId },
            include: {
                story: {
                    select: { episodeId: true },
                },
                episodeLocation: {
                    include: {
                        seriesLocation: true,
                    },
                },
                referenceImage: true,
            },
        });
        if (!scene || scene.story.episodeId !== episodeId) {
            return notFoundResponse("Scene");
        }
        if (!scene.episodeLocation?.seriesLocationId) {
            return errorResponse("Scene is not linked to a series location via episode location", 400);
        }

        // Update the series location with scene data
        // Note: setting now comes from EpisodeLocation, not Scene
        const updated = await prisma.seriesLocation.update({
            where: { id: scene.episodeLocation.seriesLocationId },
            data: {
                name: scene.name || undefined,
                description: scene.description,
                setting: scene.episodeLocation.setting || undefined,
                mood: scene.mood,
                // Sync image from referenceImage
                imageUrl: scene.referenceImage?.imageUrl || undefined,
                thumbnailUrl: scene.referenceImage?.thumbnailUrl || undefined,
            },
        });

        // Update sync tracking on the scene
        await prisma.scene.update({
            where: { id: sceneId },
            data: {
                lastSyncedAt: new Date(),
                lastSyncDirection: "to-series",
            },
        });

        return successResponse({
            message: "Series location updated from episode scene",
            seriesLocation: updated,
            imageSynced: !!scene.referenceImage?.imageUrl,
        });
    } catch (error) {
        return handleApiError(error, "sync scene to series");
    }
}
