/**
 * POST /api/artifacts/images/history/:resourceType/:resourceId/compare
 * Compare multiple image artifacts (must all belong to the same resource)
 */

import { NextRequest } from "next/server";
import { ImageArtifactService } from "@/lib/episode/services/imageArtifactService";
import { handleApiError, successResponse, badRequestResponse } from "@/lib/api/utils";

export async function POST(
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

        const body = await request.json();
        const { artifactIds } = body;

        if (!Array.isArray(artifactIds) || artifactIds.length === 0) {
            return badRequestResponse("artifactIds must be a non-empty array");
        }

        // Compare artifacts (only from this specific resource)
        const artifacts = await ImageArtifactService.compareImageArtifacts(
            resourceType as any,
            resourceId,
            artifactIds
        );

        return successResponse({ artifacts });
    } catch (error) {
        return handleApiError(error, "compare image artifacts");
    }
}
