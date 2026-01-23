/**
 * GET /api/artifacts/images/history/:resourceType/:resourceId
 * Get image artifact history for a specific resource
 * IMPORTANT: Only returns history for the specified resourceId, not all resources
 */

import { NextRequest } from "next/server";
import { ImageArtifactService } from "@/lib/episode/services/imageArtifactService";
import { handleApiError, successResponse, badRequestResponse } from "@/lib/api/utils";
import type { ImageArtifactType } from "@prisma/client";

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ resourceType: string; resourceId: string }> }
) {
    try {
        const { resourceType, resourceId } = await params;

        // Validate resourceType
        const validResourceTypes = ["character", "location", "item", "panel", "scene", "episode", "series"];
        if (!validResourceTypes.includes(resourceType)) {
            return badRequestResponse(`Invalid resourceType: ${resourceType}. Must be one of: ${validResourceTypes.join(", ")}`);
        }

        // Parse query parameters
        const searchParams = request.nextUrl.searchParams;
        const artifactType = searchParams.get("artifactType") as ImageArtifactType | null;
        const batchId = searchParams.get("batchId");
        const favorite = searchParams.get("favorite") === "true" ? true : searchParams.get("favorite") === "false" ? false : null;
        const limit = searchParams.get("limit") ? parseInt(searchParams.get("limit")!, 10) : 50;
        const offset = searchParams.get("offset") ? parseInt(searchParams.get("offset")!, 10) : 0;

        // Get history (only for this specific resource)
        const result = await ImageArtifactService.getImageArtifactHistory({
            resourceType: resourceType as any,
            resourceId,
            artifactType: artifactType || undefined,
            batchId: batchId || null,
            favorite,
            limit,
            offset,
        });

        return successResponse(result);
    } catch (error) {
        return handleApiError(error, "get image artifact history");
    }
}
