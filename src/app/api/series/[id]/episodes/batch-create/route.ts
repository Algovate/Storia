import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, errorResponse } from "@/lib/api/utils";
import { z } from "zod";

const batchCreateSchema = z.object({
    briefIds: z.array(z.string().min(1)).min(1, "At least one brief ID required"),
});

/**
 * POST /api/series/[id]/episodes/batch-create
 * Batch create Episodes from EpisodeBriefs
 */
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: seriesId } = await params;
    try {
        // Verify series exists
        const series = await prisma.series.findUnique({
            where: { id: seriesId },
        });

        if (!series) {
            return errorResponse("Series not found", 404);
        }

        const body = await request.json();
        const data = batchCreateSchema.parse(body);

        // Fetch all briefs
        const briefs = await prisma.episodeBrief.findMany({
            where: {
                id: { in: data.briefIds },
                seriesId,
            },
        });

        if (briefs.length === 0) {
            return errorResponse("No valid briefs found", 400);
        }

        const createdEpisodes: Array<{ briefId: string; episodeId: string }> = [];
        const failed: Array<{ briefId: string; error: string }> = [];

        for (const brief of briefs) {
            // Skip if already has an episode
            if (brief.episodeId) {
                failed.push({
                    briefId: brief.id,
                    error: "Brief already linked to an episode",
                });
                continue;
            }

            try {
                // Create episode with series baseline config
                const episode = await prisma.episode.create({
                    data: {
                        seriesId,
                        name: brief.title || `Episode ${brief.episodeNumber}`,
                        description: brief.synopsis,
                        episodeNumber: brief.episodeNumber,
                        // Inherit series configuration
                        representationType: series.representationType || "comic",
                        panelingStrategy: series.panelingStrategy || "shot_based",
                        stylePreset: series.stylePreset,
                        styleDetail: series.styleDetail,
                        globalNegativePrompt: series.globalNegativePrompt,
                        consistencyProfile: series.consistencyProfile,
                        narratorVoiceConfig: series.narratorVoiceConfig,
                        ttsModel: series.ttsModel || "volcengine",
                        bgmConfig: series.bgmConfig,
                        highFidelityMode: series.highFidelityMode,
                        imageResolution: series.imageResolution || "1K",
                        imageGenModel: series.imageGenModel || "gemini",
                        videoModel: series.videoModel || "local-ffmpeg",

                        // Initialize Story with brief synopsis
                        story: {
                            create: {
                                rawText: brief.synopsis || ""
                            }
                        }
                    },
                });

                // Update brief with episode link and status
                await prisma.episodeBrief.update({
                    where: { id: brief.id },
                    data: {
                        episodeId: episode.id,
                        status: "generated",
                    },
                });

                createdEpisodes.push({
                    briefId: brief.id,
                    episodeId: episode.id,
                });
            } catch (error) {
                failed.push({
                    briefId: brief.id,
                    error: error instanceof Error ? error.message : "Unknown error",
                });
            }
        }

        return successResponse({
            createdEpisodes,
            failed,
            summary: {
                total: data.briefIds.length,
                created: createdEpisodes.length,
                failed: failed.length,
            },
        }, 201);
    } catch (error) {
        return handleApiError(error, "batch create episodes");
    }
}
