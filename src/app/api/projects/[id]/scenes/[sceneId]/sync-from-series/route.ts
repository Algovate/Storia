import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { handleApiError, notFoundResponse, successResponse, errorResponse } from "@/lib/apiUtils";

// POST /api/projects/[id]/scenes/[sceneId]/sync-from-series
// Updates this project scene with the linked series location's data
export async function POST(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; sceneId: string }> }
) {
    const { id: projectId, sceneId } = await params;
    try {
        // Get the scene with its series link
        const scene = await prisma.scene.findFirst({
            where: { id: sceneId },
            include: {
                story: {
                    select: { projectId: true },
                },
                seriesLocation: true,
                referenceImage: true,
            },
        });
        if (!scene || scene.story.projectId !== projectId) {
            return notFoundResponse("Scene");
        }
        if (!scene.seriesLocationId || !scene.seriesLocation) {
            return errorResponse("Scene is not linked to a series location", 400);
        }

        const sl = scene.seriesLocation;

        // Update the scene with series location data
        await prisma.scene.update({
            where: { id: sceneId },
            data: {
                name: sl.name,
                description: sl.description || "",
                setting: sl.setting,
                mood: sl.mood,
                // Sync tracking
                lastSyncedAt: new Date(),
                lastSyncDirection: "from-series",
            },
        });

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
            include: { referenceImage: true },
        });

        return successResponse({
            message: "Project scene updated from series location",
            scene: updated,
            imageSynced,
        });
    } catch (error) {
        return handleApiError(error, "sync scene from series");
    }
}
