/**
 * POST /api/artifacts/images/history/artifact/:id/favorite
 * Mark/unmark an image artifact as favorite
 */

import type { NextRequest } from "next/server";
import { ImageArtifactService } from "@/lib/episode/services/imageArtifactService";
import { handleApiError, successResponse, badRequestResponse } from "@/lib/api/utils";
import prisma from "@/lib/infra/db";

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;

        const body = await request.json();
        const { isFavorite } = body;

        if (typeof isFavorite !== "boolean") {
            return badRequestResponse("isFavorite must be a boolean");
        }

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

        // Mark as favorite
        await ImageArtifactService.markImageAsFavorite(
            artifact.resourceType as "character" | "location" | "item" | "panel" | "scene" | "episode" | "series",
            artifact.resourceId,
            id,
            isFavorite
        );

        return successResponse({ message: `Artifact ${isFavorite ? "marked" : "unmarked"} as favorite` });
    } catch (error) {
        return handleApiError(error, "mark image artifact as favorite");
    }
}
