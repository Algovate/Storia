/**
 * DELETE /api/artifacts/videos/history/artifact/:id
 * Delete a video artifact (soft delete)
 * 
 * POST /api/artifacts/videos/history/artifact/:id/restore
 * Restore a deleted video artifact
 */

import type { NextRequest } from "next/server";
import { VideoArtifactService } from "@/lib/episode/services/videoArtifactService";
import { handleApiError, successResponse, badRequestResponse } from "@/lib/api/utils";
import prisma from "@/lib/infra/db";

export async function DELETE(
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

        // Delete artifact
        await VideoArtifactService.deleteVideoArtifact(
            artifact.resourceType as "panel" | "episode",
            artifact.resourceId,
            id
        );

        return successResponse({ message: "Artifact deleted" });
    } catch (error) {
        return handleApiError(error, "delete video artifact");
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

        // Restore artifact
        await VideoArtifactService.restoreVideoArtifact(
            artifact.resourceType as "panel" | "episode",
            artifact.resourceId,
            id
        );

        return successResponse({ message: "Artifact restored" });
    } catch (error) {
        return handleApiError(error, "restore video artifact");
    }
}
