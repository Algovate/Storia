import type { NextRequest } from "next/server";
import { getEpisodeId, handleApiError, successResponse } from "@/lib/api/utils";
import { BaselineService } from "@/lib/episode/services/baselineService";

// POST /api/episodes/[id]/sync-style - Manually sync series style to episode
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);
        const body = await request.json();
        const forceSync = body.forceSync === true; // Optional: force sync all fields, ignoring locks

        const syncedFields = await BaselineService.syncSeriesStyle(episodeId, forceSync);

        return successResponse({
            syncedFields,
            message: syncedFields.length > 0
                ? `Synced ${syncedFields.length} style field(s) from series`
                : "No style fields needed syncing",
        });
    } catch (error) {
        return handleApiError(error, "sync style");
    }
}
