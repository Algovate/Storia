import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, notFoundResponse, successResponse, errorResponse, getRouteParams } from "@/lib/api/utils";
import { z } from "zod";

const promoteItemSchema = z.object({
    itemId: z.string().min(1, "Item ID is required"),
});

/**
 * POST /api/episodes/[id]/items/[itemId]/promote
 * Promote an episode item to a series item template
 */
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; itemId: string }> }
) {
    try {
        const { id: episodeId, itemId } = await getRouteParams(params);
        
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            select: { seriesId: true },
        });

        if (!episode || !episode.seriesId) {
            return errorResponse("Episode does not belong to a series", 400);
        }

        const seriesId = episode.seriesId;

        // Fetch the episode item
        const episodeItem = await prisma.episodeItem.findUnique({
            where: { id: itemId },
        });

        if (!episodeItem) {
            return notFoundResponse("Episode item");
        }

        // Verify the item belongs to this episode
        if (episodeItem.episodeId !== episodeId) {
            return errorResponse("Item does not belong to this episode", 400);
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
                isConfirmed: episodeItem.isConfirmed,
            },
        });

        // Link the original episode item back to the new series item
        await prisma.episodeItem.update({
            where: { id: itemId },
            data: { seriesItemId: seriesItem.id },
        });

        console.log(`[Series] Promoted item "${episodeItem.name}" to series ${seriesId}`);

        return successResponse({
            seriesItem,
            linkedItemId: itemId,
        }, 201);
    } catch (error) {
        return handleApiError(error, "promote item to series");
    }
}
