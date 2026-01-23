/**
 * POST /api/artifacts/videos/history/:resourceType/:resourceId/compare
 * Compare multiple video artifacts (must all belong to the same resource)
 */

import { NextRequest } from "next/server";
import { VideoArtifactService } from "@/lib/episode/services/videoArtifactService";
import { handleApiError, successResponse, badRequestResponse } from "@/lib/api/utils";

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ resourceType: string; resourceId: string }> }
) {
    try {
        const { resourceType, resourceId } = await params;

        // Validate resourceType
        const validResourceTypes = ["panel", "episode"];
        if (!validResourceTypes.includes(resourceType)) {
            return badRequestResponse(`Invalid resourceType: ${resourceType}. Must be one of: ${validResourceTypes.join(", ")}`);
        }

        const body = await request.json();
        const { artifactIds } = body;

        if (!Array.isArray(artifactIds) || artifactIds.length === 0) {
            return badRequestResponse("artifactIds must be a non-empty array");
        }

        // Compare artifacts (only from this specific resource)
        const artifacts = await VideoArtifactService.compareVideoArtifacts(
            resourceType as any,
            resourceId,
            artifactIds
        );

        return successResponse({ artifacts });
    } catch (error) {
        return handleApiError(error, "compare video artifacts");
    }
}
