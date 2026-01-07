
import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { handleApiError, successResponse, notFoundResponse, badRequestResponse } from "@/lib/apiUtils";
import { AsyncTaskType } from "@prisma/client";
import { getContinuationChainContext } from "@/lib/panels/chainUtils";

// POST /api/episodes/[id]/panels/[panelId]/end-frame
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: episodeId, panelId } = await params;

        // 1. Get Panel & Episode
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                characters: { include: { referenceImages: true } },
            }
        });

        if (!episode) return notFoundResponse("Episode");

        const panel = await prisma.panel.findUnique({
            where: { id: panelId, episodeId },
            include: { scene: true }
        });

        if (!panel) return notFoundResponse("Panel");

        if (!panel.imageUrl) {
            return badRequestResponse("Panel must have an image to generate an end frame.");
        }

        // Get all panels to calculate chain context
        const allPanels = await prisma.panel.findMany({
            where: { episodeId },
            orderBy: { order: "asc" },
        });

        // Calculate chain context
        const chainContext = getContinuationChainContext(panel, allPanels);

        // 3. Prepare Context
        const mainCharacter = episode.characters.find(c => c.isMain);
        const characterDescription = mainCharacter
            ? `${mainCharacter.name}: ${mainCharacter.appearance}, ${mainCharacter.clothing}`
            : "Character matching reference";

        // Get duration from panel
        const duration = panel.targetVideoDuration || panel.videoDuration || undefined;

        // 4. Create Async Task with enhanced parameters
        const task = await prisma.asyncTask.create({
            data: {
                episodeId,
                type: AsyncTaskType.IMAGE_GENERATION,
                status: "PENDING",
                progress: 0,
                panelId: panelId,
                metadata: JSON.stringify({
                    subType: "END_FRAME",
                    panelId: panelId,
                    startFrameUrl: panel.imageUrl,
                    action: panel.action,
                    cameraMotion: panel.cameraMotion,
                    characterDescription: characterDescription,
                    aspectRatio: episode.aspectRatio || "16:9",
                    // 🆕 Enhanced parameters
                    duration,
                    chainContext: chainContext.isInChain ? {
                        isInChain: chainContext.isInChain,
                        progressRatio: chainContext.progressRatio,
                        chainHeadAction: chainContext.chainHeadAction,
                    } : undefined,
                })
            }
        });

        // 5. Return 202 Accepted
        return successResponse({
            taskId: task.id,
            status: "PENDING",
            message: "End frame generation task queued"
        }, 202);

    } catch (error) {
        return handleApiError(error, "generate end frame");
    }
}
