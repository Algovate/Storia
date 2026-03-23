import { NextRequest, NextResponse } from "next/server";
import { getRouteParams, handleApiError, successResponse, notFoundResponse, badRequestResponse } from "@/lib/api/utils";
import { ImageArtifactService } from "@/lib/episode/services/imageArtifactService";
import { VideoArtifactService } from "@/lib/episode/services/videoArtifactService";
import prisma from "@/lib/infra/db";
import { requireEpisodeOwnership } from "@/lib/auth/utils";
import type { GenerationHistory } from "@/types/episode";

/**
 * GET /api/episodes/[id]/panels/[panelId]/generations
 * Get all generation history for a panel, optionally filtered by type
 * 
 * NOTE: This endpoint now uses the new ArtifactHistory system.
 * Returns data in the old GenerationHistory format for backward compatibility with UI.
 */
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: episodeId, panelId } = await getRouteParams(params);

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

        // Get type filter from query params
        const searchParams = request.nextUrl.searchParams;
        const typeParam = searchParams.get("type");
        const type = typeParam && ["image", "video", "aiVideo"].includes(typeParam) ? typeParam : undefined;

        const generations: GenerationHistory[] = [];

        // Get image artifacts if type is "image" or not specified
        if (!type || type === "image") {
            const imageHistory = await ImageArtifactService.getImageArtifactHistory({
                resourceType: "panel",
                resourceId: panelId,
                artifactType: "PANEL_IMAGE",
                limit: 100,
            });

            for (const artifact of imageHistory.artifacts) {
                let similarityScore: number | null = null;
                if (artifact.metadata) {
                    try {
                        const parsed = JSON.parse(artifact.metadata);
                        if (typeof parsed === "object" && parsed !== null && typeof parsed.similarityScore === "number") {
                            similarityScore = parsed.similarityScore;
                        }
                    } catch {
                        // Ignore parse errors
                    }
                }

                generations.push({
                    id: artifact.id,
                    panelId,
                    attemptNumber: artifact.generationIndex || 1,
                    generationType: "image",
                    imageUrl: artifact.imageUrl,
                    imageData: null,
                    similarityScore,
                    videoUrl: null,
                    aiVideoUrl: null,
                    videoDuration: null,
                    videoModel: null,
                    status: "SUCCESS",
                    errorMessage: null,
                    prompt: artifact.prompt || null,
                    metadata: artifact.metadata || null,
                    createdAt: artifact.createdAt,
                });
            }
        }

        // Get video artifacts if type is "video" or "aiVideo" or not specified
        if (!type || type === "video" || type === "aiVideo") {
            const videoHistory = await VideoArtifactService.getVideoArtifactHistory({
                resourceType: "panel",
                resourceId: panelId,
                artifactType: type === "video" ? "VIDEO" : type === "aiVideo" ? "AI_VIDEO" : undefined,
                limit: 100,
            });

            for (const artifact of videoHistory.artifacts) {
                generations.push({
                    id: artifact.id,
                    panelId,
                    attemptNumber: artifact.generationIndex || 1,
                    generationType: artifact.artifactType === "AI_VIDEO" ? "aiVideo" : "video",
                    imageUrl: null,
                    imageData: null,
                    similarityScore: null,
                    videoUrl: artifact.videoUrl || null,
                    aiVideoUrl: artifact.aiVideoUrl || null,
                    videoDuration: artifact.duration || null,
                    videoModel: artifact.model || null,
                    status: "SUCCESS",
                    errorMessage: null,
                    prompt: artifact.prompt || null,
                    metadata: artifact.metadata || null,
                    createdAt: artifact.createdAt,
                });
            }
        }

        // Sort by creation date (newest first)
        generations.sort((a, b) => {
            const dateA = new Date(a.createdAt).getTime();
            const dateB = new Date(b.createdAt).getTime();
            return dateB - dateA;
        });

        return successResponse({
            generations,
        });
    } catch (error) {
        return handleApiError(error, "get panel generations");
    }
}
