/**
 * DELETE /api/artifacts/images/history/artifact/:id
 * Delete an image artifact (soft delete)
 * 
 * POST /api/artifacts/images/history/artifact/:id/restore
 * Restore a deleted image artifact
 */

import type { NextRequest } from "next/server";
import { ImageArtifactService } from "@/lib/episode/services/imageArtifactService";
import { handleApiError, successResponse, badRequestResponse } from "@/lib/api/utils";
import prisma from "@/lib/infra/db";

export async function DELETE(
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

        // Delete artifact
        await ImageArtifactService.deleteImageArtifact(
            artifact.resourceType as "character" | "location" | "item" | "panel" | "scene" | "episode" | "series",
            artifact.resourceId,
            id
        );

        return successResponse({ message: "Artifact deleted" });
    } catch (error) {
        return handleApiError(error, "delete image artifact");
    }
}

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const url = new URL(request.url);
        const action = url.searchParams.get("action");

        if (action !== "restore") {
            return badRequestResponse("Invalid action. Use ?action=restore to restore an artifact");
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

        // Restore artifact
        await ImageArtifactService.restoreImageArtifact(
            artifact.resourceType as "character" | "location" | "item" | "panel" | "scene" | "episode" | "series",
            artifact.resourceId,
            id
        );

        return successResponse({ message: "Artifact restored" });
    } catch (error) {
        return handleApiError(error, "restore image artifact");
    }
}
