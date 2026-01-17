import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, notFoundResponse, successResponse, errorResponse, getRouteParams } from "@/lib/api/utils";

// POST /api/episodes/[id]/items/[itemId]/sync-from-series
// Updates this episode item with the linked series item's data
export async function POST(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; itemId: string }> }
) {
    try {
        const { id: episodeId, itemId } = await getRouteParams(params);
        
        // Get the episode item with its series link
        const item = await prisma.episodeItem.findFirst({
            where: { id: itemId, episodeId },
            include: {
                seriesItem: true,
            },
        });
        
        if (!item) {
            return notFoundResponse("Episode item");
        }
        
        if (!item.seriesItemId || !item.seriesItem) {
            return errorResponse("Item is not linked to a series item", 400);
        }

        const si = item.seriesItem;

        // Update the episode item with series item data
        const updated = await prisma.episodeItem.update({
            where: { id: itemId },
            data: {
                name: si.name,
                description: si.description,
                category: si.category,
                imageUrl: si.imageUrl,
                thumbnailUrl: si.thumbnailUrl,
            },
        });

        return successResponse({
            message: "Episode item updated from series item",
            item: updated,
        });
    } catch (error) {
        return handleApiError(error, "sync item from series");
    }
}
