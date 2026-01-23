/**
 * GET /api/artifacts/images/history/:resourceType/:resourceId/batch/:batchId
 * Get image artifact history by batch (for "抽卡" comparison)
 * IMPORTANT: Only returns artifacts for the specified resourceId
 */

import { NextRequest } from "next/server";
import { ImageArtifactService } from "@/lib/episode/services/imageArtifactService";
import { handleApiError, successResponse, badRequestResponse } from "@/lib/api/utils";

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ resourceType: string; resourceId: string; batchId: string }> }
) {
    try {
        const { resourceType, resourceId, batchId } = await params;

        // Validate resourceType
        const validResourceTypes = ["character", "location", "item", "panel", "scene", "episode", "series"];
        if (!validResourceTypes.includes(resourceType)) {
            return badRequestResponse(`Invalid resourceType: ${resourceType}. Must be one of: ${validResourceTypes.join(", ")}`);
        }

        // Get batch history (only for this specific resource)
        const artifacts = await ImageArtifactService.getImageArtifactHistoryByBatch(
            resourceType as any,
            resourceId,
            batchId
        );

        return successResponse({ artifacts });
    } catch (error) {
        return handleApiError(error, "get image artifact batch history");
    }
}
