import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { getEpisodeId, handleApiError, successResponse, notFoundResponse } from "@/lib/apiUtils";
import { AsyncTaskType } from "@prisma/client";
import { getContinuationChainContext } from "@/lib/panels/chainUtils";

// POST /api/episodes/[id]/panels/batch-end-frames
// Create async tasks to generate end frames for all panels that need them
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);

        // Get episode with panels that need end frames
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                characters: { include: { referenceImages: true } },
                panels: {
                    where: {
                        useEndFrame: true,
                        endImageUrl: null,
                        imageUrl: { not: null } // Must have a start frame
                    },
                    include: { scene: true },
                    orderBy: { order: "asc" }
                }
            }
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }

        const panelsToProcess = episode.panels;
        if (panelsToProcess.length === 0) {
            return successResponse({
                message: "No panels need end frame generation",
                taskIds: [],
                total: 0
            });
        }

        // Get main character for reference
        const mainCharacter = episode.characters.find(c => c.isMain);
        const characterDescription = mainCharacter
            ? `${mainCharacter.name}: ${mainCharacter.appearance}, ${mainCharacter.clothing}`
            : "Character matching reference";

        // Fetch all panels ONCE for chain context calculation (optimized with select)
        const allPanels = await prisma.panel.findMany({
            where: { episodeId },
            orderBy: { order: "asc" },
            select: {
                id: true,
                order: true,
                imageUrl: true,
                endImageUrl: true,
                previousPanelId: true,
                chainType: true,
                action: true,
                targetVideoDuration: true,
                videoDuration: true,
            }
        });

        // Create async tasks for each panel
        const taskIds: string[] = [];

        for (const panel of panelsToProcess) {
            // Calculate chain context for this panel (uses in-memory allPanels)
            const chainContext = getContinuationChainContext(panel, allPanels as any);
            const duration = panel.targetVideoDuration || panel.videoDuration || undefined;

            const task = await prisma.asyncTask.create({
                data: {
                    episodeId,
                    panelId: panel.id,
                    type: AsyncTaskType.IMAGE_GENERATION,
                    status: "PENDING",
                    metadata: JSON.stringify({
                        subType: "END_FRAME",
                        panelId: panel.id,
                        startFrameUrl: panel.imageUrl,
                        action: panel.action,
                        cameraMotion: panel.cameraMotion,
                        characterDescription,
                        aspectRatio: episode.aspectRatio || "16:9",
                        imageGenModel: (episode as { imageGenModel?: string }).imageGenModel,
                        // 🆕 Enhanced parameters
                        duration,
                        chainContext: chainContext.isInChain ? {
                            isInChain: chainContext.isInChain,
                            progressRatio: chainContext.progressRatio,
                            chainHeadAction: chainContext.chainHeadAction,
                        } : undefined,
                    }),
                },
            });
            taskIds.push(task.id);
        }

        return successResponse({
            message: `Created ${taskIds.length} end frame generation tasks`,
            taskIds,
            total: panelsToProcess.length
        }, 202);

    } catch (error) {
        return handleApiError(error, "batch generate end frames");
    }
}

// GET /api/episodes/[id]/panels/batch-end-frames
// Get count of panels that need end frames
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);

        const count = await prisma.panel.count({
            where: {
                episodeId,
                useEndFrame: true,
                endImageUrl: null,
                imageUrl: { not: null }
            }
        });

        const totalWithRecommendation = await prisma.panel.count({
            where: {
                episodeId,
                useEndFrame: true
            }
        });

        const alreadyGenerated = totalWithRecommendation - count;

        return successResponse({
            needsGeneration: count,
            alreadyGenerated,
            totalRecommended: totalWithRecommendation
        });

    } catch (error) {
        return handleApiError(error, "get batch end frame status");
    }
}
