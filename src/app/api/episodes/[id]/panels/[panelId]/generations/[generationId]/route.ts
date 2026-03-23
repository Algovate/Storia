import { NextRequest, NextResponse } from "next/server";
import { getRouteParams, handleApiError, successResponse, notFoundResponse } from "@/lib/api/utils";
import { ImageArtifactService } from "@/lib/episode/services/imageArtifactService";
import { VideoArtifactService } from "@/lib/episode/services/videoArtifactService";
import prisma from "@/lib/infra/db";
import { requireEpisodeOwnership } from "@/lib/auth/utils";

/**
 * DELETE /api/episodes/[id]/panels/[panelId]/generations/[generationId]
 * Delete a generation record
 * 
 * NOTE: This endpoint now uses the new ArtifactHistory system via compatibility layer
 */
export async function DELETE(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string; generationId: string }> }
) {
    try {
        const { id: episodeId, panelId, generationId } = await getRouteParams(params);

        // Check ownership
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof NextResponse) return authResult;

        // Verify panel exists and belongs to episode
        const panel = await prisma.panel.findFirst({
            where: {
                id: panelId,
                episodeId,
            },
        });

        if (!panel) {
            return notFoundResponse("Panel");
        }

        // Determine generation type by checking artifact history
        const imageArtifact = await prisma.imageArtifactHistory.findUnique({
            where: { id: generationId },
            select: {
                resourceType: true,
                resourceId: true,
            },
        });

        const videoArtifact = await prisma.videoArtifactHistory.findUnique({
            where: { id: generationId },
            select: {
                resourceType: true,
                resourceId: true,
            },
        });

        if (!imageArtifact && !videoArtifact) {
            return notFoundResponse("Generation");
        }

        // Delete the generation using new ArtifactHistory system
        if (imageArtifact) {
            if (imageArtifact.resourceId !== panelId || imageArtifact.resourceType !== "panel") {
                return notFoundResponse("Generation");
            }
            await ImageArtifactService.deleteImageArtifact(
                imageArtifact.resourceType,
                imageArtifact.resourceId,
                generationId
            );
        } else if (videoArtifact) {
            if (videoArtifact.resourceId !== panelId || videoArtifact.resourceType !== "panel") {
                return notFoundResponse("Generation");
            }
            await VideoArtifactService.deleteVideoArtifact(
                videoArtifact.resourceType,
                videoArtifact.resourceId,
                generationId
            );
        }

        return successResponse({
            message: "Generation deleted",
        });
    } catch (error) {
        return handleApiError(error, "delete generation");
    }
}
