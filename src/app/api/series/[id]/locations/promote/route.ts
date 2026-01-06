import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { handleApiError, notFoundResponse, successResponse, errorResponse } from "@/lib/apiUtils";
import { z } from "zod";

const promoteLocationSchema = z.object({
    sceneId: z.string().min(1, "Scene ID is required"),
});

/**
 * POST /api/series/[id]/locations/promote
 * Promote a episode scene to a series location template
 */
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: seriesId } = await params;
    try {
        const series = await prisma.series.findUnique({ where: { id: seriesId } });
        if (!series) {
            return notFoundResponse("Series");
        }

        const body = await request.json();
        const { sceneId } = promoteLocationSchema.parse(body);

        // Fetch the episode scene with its reference image
        const scene = await prisma.scene.findUnique({
            where: { id: sceneId },
            include: {
                referenceImage: true,
                story: {
                    select: {
                        episode: { select: { seriesId: true } }
                    }
                }
            },
        });

        if (!scene) {
            return notFoundResponse("Scene");
        }

        // Verify the scene's episode belongs to this series
        if (scene.story.episode.seriesId !== seriesId) {
            return errorResponse("Scene does not belong to an episode in this series", 400);
        }

        // Check if a series location with this name already exists
        const locationName = scene.name || scene.setting || `场景 ${sceneId.slice(-4)}`;
        const existing = await prisma.seriesLocation.findFirst({
            where: { seriesId, name: locationName },
        });
        if (existing) {
            return errorResponse(`Series location "${locationName}" already exists`, 400);
        }

        // Create the series location from episode scene
        const seriesLocation = await prisma.seriesLocation.create({
            data: {
                seriesId,
                name: locationName,
                description: scene.description,
                setting: scene.setting,
                mood: scene.mood,
                imageUrl: scene.referenceImage?.imageUrl,
                thumbnailUrl: scene.referenceImage?.thumbnailUrl,
                imageData: scene.referenceImage?.imageData,
                isConfirmed: scene.referenceImage?.isConfirmed ?? false,
            },
        });

        // Link the original scene back to the new series location
        await prisma.scene.update({
            where: { id: sceneId },
            data: { seriesLocationId: seriesLocation.id },
        });

        console.log(`[Series] Promoted scene "${locationName}" to series location in ${seriesId}`);

        return successResponse({
            seriesLocation,
            linkedSceneId: sceneId,
        }, 201);
    } catch (error) {
        return handleApiError(error, "promote scene to series location");
    }
}
