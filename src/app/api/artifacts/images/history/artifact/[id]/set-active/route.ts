/**
 * POST /api/artifacts/images/history/artifact/:id/set-active
 * Set an image artifact as active (deactivates previous active ones)
 */

import type { NextRequest } from "next/server";
import { ImageArtifactService } from "@/lib/episode/services/imageArtifactService";
import { handleApiError, successResponse, badRequestResponse } from "@/lib/api/utils";
import prisma from "@/lib/infra/db";

export async function POST(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;

        // Get artifact to find resourceType and resourceId
        const artifact = await prisma.imageArtifactHistory.findUnique({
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
        await ImageArtifactService.setActiveImageArtifact(
            artifact.resourceType as "character" | "location" | "item" | "panel" | "scene" | "episode" | "series",
            artifact.resourceId,
            id
        );

        return successResponse({ message: "Artifact set as active" });
    } catch (error) {
        return handleApiError(error, "set active image artifact");
    }
}
