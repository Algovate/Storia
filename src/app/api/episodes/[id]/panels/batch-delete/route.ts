import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { getEpisodeId, handleApiError, successResponse, badRequestResponse } from "@/lib/api/utils";
import { resequencePanelOrders } from "@/lib/panels/serverUtils";
import { z } from "zod";
import { requireEpisodeOwnership } from "@/lib/auth/utils";

const batchDeleteSchema = z.object({
    panelIds: z.array(z.string()).min(1),
});

// POST /api/episodes/[id]/panels/batch-delete - Delete multiple panels
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof Response) return authResult;
        const body = await request.json();
        const { panelIds } = batchDeleteSchema.parse(body);

        const panels = await prisma.panel.findMany({
            where: { id: { in: panelIds }, episodeId },
            select: { id: true },
        });

        if (panels.length !== panelIds.length) {
            return badRequestResponse("Some panels not found or don't belong to this episode");
        }

        const deleted = await prisma.panel.deleteMany({
            where: { id: { in: panelIds }, episodeId },
        });

        await resequencePanelOrders(episodeId);

        return successResponse({ deletedCount: deleted.count });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return badRequestResponse(`Invalid request: ${error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', ')}`);
        }
        return handleApiError(error, "batch delete panels");
    }
}
