import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { getEpisodeId, handleApiError, successResponse, badRequestResponse } from "@/lib/api/utils";
import { resequencePanelOrders } from "@/lib/panels/serverUtils";
import { z } from "zod";
import { requireEpisodeOwnership } from "@/lib/auth/utils";

const reorderPanelsSchema = z.object({
    panelOrders: z.array(z.object({
        panelId: z.string(),
        order: z.number().int().min(0),
    })),
});

// POST /api/episodes/[id]/panels/reorder
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof Response) return authResult;
        const body = await request.json();
        const { panelOrders } = reorderPanelsSchema.parse(body);

        // Validate all panels belong to this episode
        const panelIds = panelOrders.map((po) => po.panelId);
        const panels = await prisma.panel.findMany({
            where: {
                id: { in: panelIds },
                episodeId,
            },
        });

        if (panels.length !== panelIds.length) {
            return badRequestResponse("Some panels not found or don't belong to this episode");
        }

        // Update all panel orders in a transaction
        await prisma.$transaction(
            panelOrders.map(({ panelId, order }) =>
                prisma.panel.update({
                    where: { id: panelId },
                    data: { order },
                })
            )
        );

        await resequencePanelOrders(episodeId);

        return successResponse({
            message: "Panels reordered successfully",
        });
    } catch (error) {
        return handleApiError(error, "reorder panels");
    }
}
