
import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { handleApiError, successResponse, notFoundResponse, badRequestResponse } from "@/lib/apiUtils";
import { AsyncTaskType } from "@prisma/client";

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
                characters: { include: { referenceImage: true } },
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

        // 2. Load Start Frame (Validation Only - Worker will reload)
        // Actually, we can skip loading here and let worker do it, but verifying imageUrl exists is good.
        // We need to pass the imageUrl to the worker, not the data (to keep payload small)

        // 3. Prepare Context
        const mainCharacter = episode.characters.find(c => c.isMain);
        const characterDescription = mainCharacter
            ? `${mainCharacter.name}: ${mainCharacter.appearance}, ${mainCharacter.clothing}`
            : "Character matching reference";

        // 4. Create Async Task
        const task = await prisma.asyncTask.create({
            data: {
                episodeId,
                type: AsyncTaskType.IMAGE_GENERATION, // Use IMAGE_GENERATION type
                status: "PENDING",
                progress: 0,
                // Add panelId reference if schema supports it, otherwise put in metadata
                panelId: panelId,
                metadata: JSON.stringify({
                    subType: "END_FRAME", // Identify this as End Frame task
                    panelId: panelId,
                    startFrameUrl: panel.imageUrl,
                    action: panel.action,
                    cameraMotion: panel.cameraMotion,
                    characterDescription: characterDescription,
                    aspectRatio: episode.aspectRatio || "16:9"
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
