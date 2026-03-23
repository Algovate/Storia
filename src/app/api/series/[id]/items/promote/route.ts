import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, notFoundResponse, successResponse, errorResponse, getRouteParams } from "@/lib/api/utils";
import { z } from "zod";
import { requireSeriesOwnership } from "@/lib/auth/utils";

const promoteEpisodeItemSchema = z.object({
    episodeItemId: z.string().min(1, "EpisodeItemId is required"),
});

/**
 * POST /api/series/[id]/items/promote
 * Promote an episode item to a series item template
 */
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: seriesId } = await getRouteParams(params);

        // Check ownership
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof NextResponse) return authResult;

        const series = await prisma.series.findUnique({ where: { id: seriesId } });
        if (!series) {
            return notFoundResponse("Series");
        }

        const body = await request.json();
        const { episodeItemId } = promoteEpisodeItemSchema.parse(body);

        // Fetch the episode item with its episode
        const episodeItem = await prisma.episodeItem.findUnique({
            where: { id: episodeItemId },
            include: {
                episode: {
                    select: { seriesId: true }
                }
            },
        });

        if (!episodeItem) {
            return notFoundResponse("EpisodeItem");
        }

        // Verify the episode item's episode belongs to this series
        if (episodeItem.episode.seriesId !== seriesId) {
            return errorResponse("EpisodeItem does not belong to an episode in this series", 400);
        }

        // Check if the episode item is already linked to a series item
        if (episodeItem.seriesItemId) {
            return errorResponse("EpisodeItem is already linked to a series item", 400);
        }

        // Check if a series item with this name already exists
        const existing = await prisma.seriesItem.findFirst({
            where: { seriesId, name: episodeItem.name },
        });
        if (existing) {
            return errorResponse(`Series item "${episodeItem.name}" already exists`, 400);
        }

        // Create the series item from episode item
        const seriesItem = await prisma.seriesItem.create({
            data: {
                seriesId,
                name: episodeItem.name,
                description: episodeItem.description,
                category: episodeItem.category,
                imageUrl: episodeItem.imageUrl,
                thumbnailUrl: episodeItem.thumbnailUrl,
                imageData: episodeItem.imageData,
                isConfirmed: episodeItem.isConfirmed ?? false,
            },
        });

        // Link the original episode item back to the new series item
        await prisma.episodeItem.update({
            where: { id: episodeItemId },
            data: { seriesItemId: seriesItem.id },
        });

        console.log(`[Series] Promoted episode item "${episodeItem.name}" to series item in ${seriesId}`);

        return successResponse({
            seriesItem,
            linkedEpisodeItemId: episodeItemId,
        }, 201);
    } catch (error) {
        return handleApiError(error, "promote episode item to series");
    }
}
