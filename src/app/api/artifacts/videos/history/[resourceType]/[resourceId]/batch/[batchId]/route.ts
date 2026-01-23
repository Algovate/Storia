/**
 * GET /api/artifacts/videos/history/:resourceType/:resourceId/batch/:batchId
 * Get video artifact history by batch (for "抽卡" comparison)
 * IMPORTANT: Only returns artifacts for the specified resourceId
 */

import { NextRequest } from "next/server";
import { VideoArtifactService } from "@/lib/episode/services/videoArtifactService";
import { handleApiError, successResponse, badRequestResponse } from "@/lib/api/utils";

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ resourceType: string; resourceId: string; batchId: string }> }
) {
    try {
        const { resourceType, resourceId, batchId } = await params;

        // Validate resourceType
        const validResourceTypes = ["panel", "episode"];
        if (!validResourceTypes.includes(resourceType)) {
            return badRequestResponse(`Invalid resourceType: ${resourceType}. Must be one of: ${validResourceTypes.join(", ")}`);
        }

        // Get batch history (only for this specific resource)
        const artifacts = await VideoArtifactService.getVideoArtifactHistoryByBatch(
            resourceType as any,
            resourceId,
            batchId
        );

        return successResponse({ artifacts });
    } catch (error) {
        return handleApiError(error, "get video artifact batch history");
    }
}
