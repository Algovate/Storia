import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, notFoundResponse, successResponse, errorResponse } from "@/lib/api/utils";
import { sceneReferenceImageSelect } from "@/lib/infra/queryBuilders";

// POST /api/episodes/[id]/scenes/[sceneId]/sync-from-series
// Updates this episode scene with the linked series location's data
export async function POST(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; sceneId: string }> }
) {
    const { id: episodeId, sceneId } = await params;
    try {
        // Get the scene with its episode location and series location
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
        if (!scene.episodeLocation?.seriesLocationId || !scene.episodeLocation.seriesLocation) {
            return errorResponse("Scene is not linked to a series location via episode location", 400);
        }

        const sl = scene.episodeLocation.seriesLocation;

        // Update the scene with series location data
        // Note: setting is now in EpisodeLocation, not Scene
        await prisma.scene.update({
            where: { id: sceneId },
            data: {
                name: sl.name,
                description: sl.description || "",
                mood: sl.mood,
                // Sync tracking
                lastSyncedAt: new Date(),
                lastSyncDirection: "from-series",
            },
        });

        // Update EpisodeLocation setting if series location has one
        if (sl.setting && scene.episodeLocation) {
            await prisma.episodeLocation.update({
                where: { id: scene.episodeLocation.id },
                data: {
                    setting: sl.setting,
                },
            });
        }

        // Sync image: update or create sceneReferenceImage
        let imageSynced = false;
        if (sl.imageUrl) {
            if (scene.referenceImage) {
                // Update existing referenceImage
                await prisma.sceneReferenceImage.update({
                    where: { id: scene.referenceImage.id },
                    data: {
                        imageUrl: sl.imageUrl,
                        thumbnailUrl: sl.thumbnailUrl,
                    },
                });
            } else {
                // Create new referenceImage
                await prisma.sceneReferenceImage.create({
                    data: {
                        sceneId: sceneId,
                        imageUrl: sl.imageUrl,
                        thumbnailUrl: sl.thumbnailUrl,
                        isConfirmed: true,
                    },
                });
            }
            imageSynced = true;
        }

        // Fetch updated scene
        const updated = await prisma.scene.findUnique({
            where: { id: sceneId },
            include: {
                referenceImage: {
                    select: sceneReferenceImageSelect,
                },
            },
        });

        return successResponse({
            message: "Episode scene updated from series location",
            scene: updated,
            imageSynced,
        });
    } catch (error) {
        return handleApiError(error, "sync scene from series");
    }
}
