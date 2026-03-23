import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, notFoundResponse, successResponse, errorResponse } from "@/lib/api/utils";
import { z } from "zod";
import { getSceneLocationSetting, getSceneLocationName, getSceneLocationDisplay } from "@/lib/scene/utils";
import { requireSeriesOwnership } from "@/lib/auth/utils";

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
        // Check ownership
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof NextResponse) return authResult;

        const series = await prisma.series.findUnique({ where: { id: seriesId } });
        if (!series) {
            return notFoundResponse("Series");
        }

        const body = await request.json();
        const { sceneId } = promoteLocationSchema.parse(body);

        // Fetch the episode scene with its reference image and episode info
        const scene = await prisma.scene.findUnique({
            where: { id: sceneId },
            include: {
                referenceImage: true,
                episodeLocation: true,
                story: {
                    select: {
                        episode: {
                            select: {
                                seriesId: true,
                                id: true,
                            }
                        }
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
        const locationName = scene.name || getSceneLocationDisplay(scene) || `场景 ${sceneId.slice(-4)}`;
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
                setting: getSceneLocationSetting(scene) || undefined,
                mood: scene.mood,
                imageUrl: scene.referenceImage?.imageUrl,
                thumbnailUrl: scene.referenceImage?.thumbnailUrl,
                imageData: scene.referenceImage?.imageData,
                isConfirmed: scene.referenceImage?.isConfirmed ?? false,
            },
        });

        // Find or create EpisodeLocation and link it to the new series location
        const episodeId = scene.story.episode.id;
        let episodeLocation = await prisma.episodeLocation.findFirst({
            where: {
                episodeId,
                name: locationName,
            },
        });

        if (!episodeLocation) {
            // Create new EpisodeLocation
            episodeLocation = await prisma.episodeLocation.create({
                data: {
                    episodeId,
                    name: locationName,
                    description: scene.description,
                    setting: getSceneLocationSetting(scene) || undefined,
                    mood: scene.mood,
                    imageUrl: scene.referenceImage?.imageUrl,
                    thumbnailUrl: scene.referenceImage?.thumbnailUrl,
                    imageData: scene.referenceImage?.imageData,
                    isConfirmed: scene.referenceImage?.isConfirmed ?? false,
                    seriesLocationId: seriesLocation.id,
                },
            });
        } else {
            // Update existing EpisodeLocation to link to series location
            episodeLocation = await prisma.episodeLocation.update({
                where: { id: episodeLocation.id },
                data: {
                    seriesLocationId: seriesLocation.id,
                    // Update other fields if they're missing
                    description: episodeLocation.description || scene.description,
                    setting: episodeLocation.setting || seriesLocation.setting,
                    mood: episodeLocation.mood || scene.mood,
                    imageUrl: episodeLocation.imageUrl || scene.referenceImage?.imageUrl,
                    thumbnailUrl: episodeLocation.thumbnailUrl || scene.referenceImage?.thumbnailUrl,
                    imageData: episodeLocation.imageData || scene.referenceImage?.imageData,
                },
            });
        }

        // Link the scene to the EpisodeLocation
        await prisma.scene.update({
            where: { id: sceneId },
            data: { episodeLocationId: episodeLocation.id },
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
