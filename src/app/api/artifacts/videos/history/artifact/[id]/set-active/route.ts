/**
 * POST /api/artifacts/videos/history/artifact/:id/set-active
 * Set a video artifact as active (deactivates previous active ones)
 */

import type { NextRequest } from "next/server";
import { VideoArtifactService } from "@/lib/episode/services/videoArtifactService";
import { handleApiError, successResponse, badRequestResponse } from "@/lib/api/utils";
import prisma from "@/lib/infra/db";

export async function POST(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;

        // Get artifact to find resourceType and resourceId
        const artifact = await prisma.videoArtifactHistory.findUnique({
            where: { id },
            select: {
                resourceType: true,
                resourceId: true,
            },
        });

        if (!artifact) {
            return badRequestResponse("Artifact not found");
        }

        // Set as active
        await VideoArtifactService.setActiveVideoArtifact(
            artifact.resourceType as "panel" | "episode",
            artifact.resourceId,
            id
        );

        return successResponse({ message: "Artifact set as active" });
    } catch (error) {
        return handleApiError(error, "set active video artifact");
    }
}
