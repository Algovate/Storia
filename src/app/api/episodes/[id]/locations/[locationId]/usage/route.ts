import type { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, getRouteParams } from "@/lib/api/utils";

// GET /api/episodes/[id]/locations/[locationId]/usage - get location usage info
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; locationId: string }> }
) {
    try {
        const { locationId } = await getRouteParams(params);

        // Get scenes that reference this episode location
        // Note: Only check episodeLocationId, not seriesLocationId
        // seriesLocationId references SeriesLocation, not EpisodeLocation
        const scenes = await prisma.scene.findMany({
            where: {
                episodeLocationId: locationId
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
