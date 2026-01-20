import { NextRequest } from "next/server";
import { getRouteParams, handleApiError, successResponse, notFoundResponse, badRequestResponse } from "@/lib/api/utils";
import { GenerationService, type GenerationType } from "@/lib/episode/services/generationService";
import prisma from "@/lib/infra/db";

/**
 * GET /api/episodes/[id]/panels/[panelId]/generations
 * Get all generation history for a panel, optionally filtered by type
 */
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: episodeId, panelId } = await getRouteParams(params);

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
        const type: GenerationType | undefined = typeParam && ["image", "video", "aiVideo"].includes(typeParam)
            ? (typeParam as GenerationType)
            : undefined;

        // Get generations
        const generations = await GenerationService.getPanelGenerations(panelId, type);

        return successResponse({
            generations,
        });
    } catch (error) {
        return handleApiError(error, "get panel generations");
    }
}
