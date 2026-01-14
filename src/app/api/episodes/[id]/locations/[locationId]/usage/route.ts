import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { handleApiError, successResponse, getRouteParams } from "@/lib/apiUtils";

// GET /api/episodes/[id]/locations/[locationId]/usage - get location usage info
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; locationId: string }> }
) {
    try {
        const { locationId } = await getRouteParams(params);

        // Get scenes that reference this location
        const scenes = await prisma.scene.findMany({
            where: {
                OR: [
                    { episodeLocationId: locationId },
                    { seriesLocationId: locationId }
                ]
            },
            select: { id: true, name: true, order: true },
            orderBy: { order: 'asc' },
        });

        return successResponse({
            scenes,
        });
    } catch (error) {
        return handleApiError(error, "get location usage");
    }
}
