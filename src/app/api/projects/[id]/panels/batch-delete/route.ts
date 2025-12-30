import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { getProjectId, handleApiError, successResponse, badRequestResponse } from "@/lib/apiUtils";
import { resequencePanelOrders } from "@/lib/panelUtils";
import { z } from "zod";

const batchDeleteSchema = z.object({
    panelIds: z.array(z.string()).min(1),
});

// POST /api/projects/[id]/panels/batch-delete - Delete multiple panels
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const projectId = await getProjectId(params);
        const body = await request.json();
        const { panelIds } = batchDeleteSchema.parse(body);

        const panels = await prisma.panel.findMany({
            where: { id: { in: panelIds }, projectId },
            select: { id: true },
        });

        if (panels.length !== panelIds.length) {
            return badRequestResponse("Some panels not found or don't belong to this project");
        }

        const deleted = await prisma.panel.deleteMany({
            where: { id: { in: panelIds }, projectId },
        });

        await resequencePanelOrders(projectId);

        return successResponse({ deletedCount: deleted.count });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return badRequestResponse(`Invalid request: ${error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', ')}`);
        }
        return handleApiError(error, "batch delete panels");
    }
}
