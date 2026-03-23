import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, notFoundResponse, errorResponse, getRouteParams } from "@/lib/api/utils";
import { z } from "zod";
import { requireSeriesOwnership } from "@/lib/auth/utils";

const pushItemSchema = z.object({
    episodeItemId: z.string(),
});

// POST /api/series/[id]/items/push
// Updates a series item with data from an episode item
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: seriesId } = await getRouteParams(params);

        // Check ownership
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof NextResponse) return authResult;

        const body = await request.json();
        const { episodeItemId } = pushItemSchema.parse(body);

        // 1. Fetch Episode Item
        const episodeItem = await prisma.episodeItem.findUnique({
            where: { id: episodeItemId },
        });

        if (!episodeItem) {
            return notFoundResponse("Episode item");
        }

        if (!episodeItem.seriesItemId) {
            return errorResponse("Item is not linked to a series item", 400);
        }

        // 2. Fetch Series Item to ensure it exists and belongs to this series
        const seriesItem = await prisma.seriesItem.findUnique({
            where: { id: episodeItem.seriesItemId },
        });

        if (!seriesItem) {
            return notFoundResponse("Series item");
        }

        if (seriesItem.seriesId !== seriesId) {
            return errorResponse("Series item does not belong to this series", 400);
        }

        // 3. Prepare Update Data
        // Overwrite series item fields with episode item fields
        const updateData: any = {
            name: episodeItem.name,
            description: episodeItem.description,
            category: episodeItem.category,
        };

        // 4. Handle Image
        // If episode item has an image, update the series item image
        // Series Items store image URL directly
        if (episodeItem.imageUrl) {
            updateData.imageUrl = episodeItem.imageUrl;
            updateData.thumbnailUrl = episodeItem.thumbnailUrl;
            updateData.imageData = episodeItem.imageData;
            updateData.isConfirmed = episodeItem.isConfirmed;
        }

        // 5. Perform Update
        const updatedSeriesItem = await prisma.seriesItem.update({
            where: { id: seriesItem.id },
            data: updateData,
        });

        return successResponse({ seriesItem: updatedSeriesItem });

    } catch (error) {
        return handleApiError(error, "push episode item to series");
    }
}
