import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getRouteParams, handleApiError, successResponse, notFoundResponse, badRequestResponse } from "@/lib/api/utils";
import { ImageArtifactService } from "@/lib/episode/services/imageArtifactService";
import { VideoArtifactService } from "@/lib/episode/services/videoArtifactService";
import prisma from "@/lib/infra/db";
import { selectedImageGenerationSelect, selectedGenerationSelect } from "@/lib/infra/queryBuilders";
import { requireEpisodeOwnership } from "@/lib/auth/utils";

const selectGenerationSchema = z.object({
    type: z.enum(["image", "video", "aiVideo"]),
});

/**
 * POST /api/episodes/[id]/panels/[panelId]/generations/[generationId]/select
 * Select a generation to use for a panel
 * 
 * NOTE: This endpoint now uses the new ArtifactHistory system via compatibility layer
 */
export async function POST(
    request: NextRequest,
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

        // Parse request body
        const body = await request.json().catch(() => ({}));
        const parsed = selectGenerationSchema.safeParse(body);

        if (!parsed.success) {
            return badRequestResponse(
                `Invalid request: ${parsed.error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', ')}`
            );
        }

        const { type } = parsed.data;

        // Select the generation using new ArtifactHistory system
        if (type === "image") {
            const artifact = await prisma.imageArtifactHistory.findUnique({
                where: { id: generationId },
                select: {
                    resourceType: true,
                    resourceId: true,
                },
            });

            if (!artifact || artifact.resourceId !== panelId || artifact.resourceType !== "panel") {
                return notFoundResponse("Generation");
            }

            await ImageArtifactService.setActiveImageArtifact(
                artifact.resourceType,
                artifact.resourceId,
                generationId
            );
        } else {
            const artifact = await prisma.videoArtifactHistory.findUnique({
                where: { id: generationId },
                select: {
                    resourceType: true,
                    resourceId: true,
                },
            });

            if (!artifact || artifact.resourceId !== panelId || artifact.resourceType !== "panel") {
                return notFoundResponse("Generation");
            }

            await VideoArtifactService.setActiveVideoArtifact(
                artifact.resourceType,
                artifact.resourceId,
                generationId
            );
        }

        // Update panel with selected generation (for backward compatibility)
        const updateData: {
            selectedImageGenerationId?: string | null;
            selectedVideoGenerationId?: string | null;
            selectedAiVideoGenerationId?: string | null;
            imageUrl?: string | null;
            videoUrl?: string | null;
            aiVideoUrl?: string | null;
            videoDuration?: number | null;
            videoModel?: string | null;
        } = {};

        if (type === "image") {
            const artifact = await prisma.imageArtifactHistory.findUnique({
                where: { id: generationId },
                select: { imageUrl: true },
            });
            if (artifact) {
                updateData.selectedImageGenerationId = generationId;
                updateData.imageUrl = artifact.imageUrl;
            }
        } else if (type === "video") {
            const artifact = await prisma.videoArtifactHistory.findUnique({
                where: { id: generationId },
                select: { videoUrl: true, duration: true, model: true },
            });
            if (artifact) {
                updateData.selectedVideoGenerationId = generationId;
                updateData.videoUrl = artifact.videoUrl;
                updateData.videoDuration = artifact.duration || null;
                updateData.videoModel = artifact.model || null;
            }
        } else if (type === "aiVideo") {
            const artifact = await prisma.videoArtifactHistory.findUnique({
                where: { id: generationId },
                select: { aiVideoUrl: true, duration: true, model: true },
            });
            if (artifact) {
                updateData.selectedAiVideoGenerationId = generationId;
                updateData.aiVideoUrl = artifact.aiVideoUrl;
                updateData.videoDuration = artifact.duration || null;
                updateData.videoModel = artifact.model || null;
            }
        }

        await prisma.panel.update({
            where: { id: panelId },
            data: updateData,
        });

        // Return updated panel
        const updatedPanel = await prisma.panel.findUnique({
            where: { id: panelId },
            select: {
                id: true,
                selectedImageGeneration: {
                    select: selectedImageGenerationSelect,
                },
                selectedVideoGeneration: {
                    select: selectedGenerationSelect,
                },
                selectedAiVideoGeneration: {
                    select: selectedGenerationSelect,
                },
            },
        });

        return successResponse({
            panel: updatedPanel,
            message: `Selected ${type} generation`,
        });
    } catch (error) {
        return handleApiError(error, "select generation");
    }
}
