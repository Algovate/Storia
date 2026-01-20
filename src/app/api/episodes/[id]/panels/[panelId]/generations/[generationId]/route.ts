import { NextRequest } from "next/server";
import { getRouteParams, handleApiError, successResponse, notFoundResponse } from "@/lib/api/utils";
import { GenerationService } from "@/lib/episode/services/generationService";
import prisma from "@/lib/infra/db";

/**
 * DELETE /api/episodes/[id]/panels/[panelId]/generations/[generationId]
 * Delete a generation record
 */
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string; generationId: string }> }
) {
    try {
        const { id: episodeId, panelId, generationId } = await getRouteParams(params);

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

        // Verify generation exists and belongs to panel
        const generation = await prisma.generationHistory.findFirst({
            where: {
                id: generationId,
                panelId,
            },
        });

        if (!generation) {
            return notFoundResponse("Generation");
        }

        // Delete the generation (service handles selection replacement if needed)
        await GenerationService.deleteGeneration(generationId);

        return successResponse({
            message: "Generation deleted",
        });
    } catch (error) {
        return handleApiError(error, "delete generation");
    }
}
