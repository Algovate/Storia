
import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { getEpisodeId, handleApiError, successResponse, badRequestResponse } from "@/lib/api/utils";
import { resolveSceneId, shiftPanelOrders } from "@/lib/panels/serverUtils";
import { resequencePanelOrders } from "@/lib/panels/serverUtils";
import { copyPanelAttributes } from "@/lib/panels/utils";
import { z } from "zod";
import { requireEpisodeOwnership } from "@/lib/auth/utils";

const createPanelSchema = z.object({
    sceneId: z.string().optional(),
    order: z.number().int().min(0),
    imageUrl: z.string().optional(), // Allow relative paths like /uploads/...
    action: z.string().optional(), // Optional action description
    sourcePanelId: z.string().optional(), // Copy attributes from this panel
});

// POST /api/episodes/[id]/panels - Create a new panel
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof Response) return authResult;
        const body = await request.json();

        const validated = createPanelSchema.parse(body);

        // 1. If sourcePanelId provided, load it to copy attributes
        let sourcePanel = null;
        if (validated.sourcePanelId) {
            sourcePanel = await prisma.panel.findFirst({
                where: { id: validated.sourcePanelId, episodeId }
            });
        }

        // 2. Resolve Scene ID
        const sceneId = await resolveSceneId(episodeId, validated.sceneId, sourcePanel?.sceneId);

        if (!sceneId) {
            return badRequestResponse("No scenes found in episode. Please create a scene first.");
        }

        // 3. Shift panels with order >= newOrder
        await shiftPanelOrders(episodeId, validated.order);

        // 4. Create the new panel, copying attributes from source if available
        // Use copyPanelAttributes to ensure startFrameDescription and shotTimeline* are not copied
        const baseAttributes = sourcePanel
            ? copyPanelAttributes(sourcePanel, {
                action: validated.action || sourcePanel.action || "New Panel",
            })
            : {};

        const panel = await prisma.panel.create({
            data: {
                episodeId,
                sceneId,
                order: validated.order,
                imageUrl: validated.imageUrl,
                action: validated.action || sourcePanel?.action || "New Panel",
                status: validated.imageUrl ? "APPROVED" : "PENDING",
                // Explicitly set to null (not copied from source):
                startFrameDescription: null,
                shotTimeline: null,
                shotTimelinePlanJson: null,
                shotTimelineGridImageUrl: null,
                shotTimelineUpdatedAt: null,
                shotTimelineGridUpdatedAt: null,
                // Copy other attributes from source if available
                ...baseAttributes,
            }
        });

        await resequencePanelOrders(episodeId);

        const updatedPanel = await prisma.panel.findUnique({
            where: { id: panel.id },
        });

        return successResponse(updatedPanel ?? panel);

    } catch (error) {
        // ... error handling
        if (error instanceof z.ZodError) {
            return badRequestResponse(`Invalid request: ${error.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', ')}`);
        }
        return handleApiError(error, "create panel");
    }
}
