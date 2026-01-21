import { NextRequest } from "next/server";
import { z } from "zod";
import { getRouteParams, handleApiError, successResponse, notFoundResponse, badRequestResponse } from "@/lib/api/utils";
import { GenerationService, type GenerationType } from "@/lib/episode/services/generationService";
import prisma from "@/lib/infra/db";
import { selectedImageGenerationSelect, selectedGenerationSelect } from "@/lib/infra/queryBuilders";

const selectGenerationSchema = z.object({
    type: z.enum(["image", "video", "aiVideo"]),
});

/**
 * POST /api/episodes/[id]/panels/[panelId]/generations/[generationId]/select
 * Select a generation to use for a panel
 */
export async function POST(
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

        // Parse request body
        const body = await request.json().catch(() => ({}));
        const parsed = selectGenerationSchema.safeParse(body);

        if (!parsed.success) {
            return badRequestResponse(
                `Invalid request: ${parsed.error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', ')}`
            );
        }

        const { type } = parsed.data;

        // Select the generation
        await GenerationService.selectGeneration(panelId, generationId, type);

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
