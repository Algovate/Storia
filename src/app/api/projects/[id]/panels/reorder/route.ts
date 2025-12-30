import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { getProjectId, handleApiError, successResponse, badRequestResponse } from "@/lib/apiUtils";
import { resequencePanelOrders } from "@/lib/panelUtils";
import { z } from "zod";

const reorderPanelsSchema = z.object({
    panelOrders: z.array(z.object({
        panelId: z.string(),
        order: z.number().int().min(0),
    })),
});

// POST /api/projects/[id]/panels/reorder
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const projectId = await getProjectId(params);
        const body = await request.json();
        const { panelOrders } = reorderPanelsSchema.parse(body);

        // Validate all panels belong to this project
        const panelIds = panelOrders.map((po) => po.panelId);
        const panels = await prisma.panel.findMany({
            where: {
                id: { in: panelIds },
                projectId,
            },
        });

        if (panels.length !== panelIds.length) {
            return badRequestResponse("Some panels not found or don't belong to this project");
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

        await resequencePanelOrders(projectId);

        return successResponse({
            message: "Panels reordered successfully",
        });
    } catch (error) {
        return handleApiError(error, "reorder panels");
    }
}
