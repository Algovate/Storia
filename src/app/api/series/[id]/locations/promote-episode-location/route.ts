import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, notFoundResponse, successResponse, errorResponse } from "@/lib/api/utils";
import { z } from "zod";
import { requireSeriesOwnership } from "@/lib/auth/utils";

const promoteEpisodeLocationSchema = z.object({
    episodeLocationId: z.string().min(1, "EpisodeLocation ID is required"),
});

/**
 * POST /api/series/[id]/locations/promote-episode-location
 * Promote an episode location to a series location template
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
        const { episodeLocationId } = promoteEpisodeLocationSchema.parse(body);

        // Fetch the episode location with its episode
        const episodeLocation = await prisma.episodeLocation.findUnique({
            where: { id: episodeLocationId },
            include: {
                episode: {
                    select: { seriesId: true }
                }
            },
        });

        if (!episodeLocation) {
            return notFoundResponse("EpisodeLocation");
        }

        // Verify the episode location's episode belongs to this series
        if (episodeLocation.episode.seriesId !== seriesId) {
            return errorResponse("EpisodeLocation does not belong to an episode in this series", 400);
        }

        // Check if the episode location is already linked to a series location
        if (episodeLocation.seriesLocationId) {
            return errorResponse("EpisodeLocation is already linked to a series location", 400);
        }

        // Check if a series location with this name already exists
        const existing = await prisma.seriesLocation.findFirst({
            where: { seriesId, name: episodeLocation.name },
        });
        if (existing) {
            return errorResponse(`Series location "${episodeLocation.name}" already exists`, 400);
        }

        // Create the series location from episode location
        const seriesLocation = await prisma.seriesLocation.create({
            data: {
                seriesId,
                name: episodeLocation.name,
                description: episodeLocation.description,
                setting: episodeLocation.setting,
                mood: episodeLocation.mood,
                imageUrl: episodeLocation.imageUrl,
                thumbnailUrl: episodeLocation.thumbnailUrl,
                imageData: episodeLocation.imageData,
                isConfirmed: episodeLocation.isConfirmed ?? false,
            },
        });

        // Link the original episode location back to the new series location
        await prisma.episodeLocation.update({
            where: { id: episodeLocationId },
            data: { seriesLocationId: seriesLocation.id },
        });

        console.log(`[Series] Promoted episode location "${episodeLocation.name}" to series location in ${seriesId}`);

        return successResponse({
            seriesLocation,
            linkedEpisodeLocationId: episodeLocationId,
        }, 201);
    } catch (error) {
        return handleApiError(error, "promote episode location to series");
    }
}
