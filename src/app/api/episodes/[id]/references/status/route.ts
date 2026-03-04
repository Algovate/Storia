import type { NextRequest } from "next/server";
import {
    getRouteParams,
    handleApiError,
    successResponse,
} from "@/lib/api/utils";
import { requireEpisodeOwnership } from "@/lib/auth/utils";
import { checkReferenceStatus } from "@/lib/episode/services/referenceCheckService";

// GET /api/episodes/[id]/references/status - Get reference image status
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getRouteParams(params).then((p) => p.id);
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof Response) return authResult;
        const status = await checkReferenceStatus(episodeId);
        return successResponse(status);
    } catch (error) {
        return handleApiError(error, "get reference status");
    }
}
