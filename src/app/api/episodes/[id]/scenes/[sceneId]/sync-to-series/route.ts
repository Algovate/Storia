import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { handleApiError, notFoundResponse, successResponse, errorResponse } from "@/lib/apiUtils";

// POST /api/episodes/[id]/scenes/[sceneId]/sync-to-series
// Updates the linked series location with this project scene's data
export async function POST(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; sceneId: string }> }
) {
    const { id: episodeId, sceneId } = await params;
    try {
        // Get the scene with its series link and referenceImage
        const scene = await prisma.scene.findFirst({
            where: { id: sceneId },
            include: {
                story: {
                    select: { episodeId: true },
                },
                referenceImage: true,
            },
        });
        if (!scene || scene.story.episodeId !== episodeId) {
            return notFoundResponse("Scene");
        }
        if (!scene.seriesLocationId) {
            return errorResponse("Scene is not linked to a series location", 400);
        }

        // Update the series location with scene data
        const updated = await prisma.seriesLocation.update({
            where: { id: scene.seriesLocationId },
            data: {
                name: scene.name || undefined,
                description: scene.description,
                setting: scene.setting,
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
            message: "Series location updated from project scene",
            seriesLocation: updated,
            imageSynced: !!scene.referenceImage?.imageUrl,
        });
    } catch (error) {
        return handleApiError(error, "sync scene to series");
    }
}
