import type { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { z } from "zod";
import {
    getRouteParams,
    handleApiError,
    successResponse,
    notFoundResponse,
    badRequestResponse,
} from "@/lib/api/utils";
import { requireEpisodeOwnership } from "@/lib/auth/utils";
import { copyPanelAttributes } from "@/lib/panels/utils";

const splitPanelSchema = z.object({
    firstPanelAction: z.string().min(1, "第一个分镜的 action 不能为空"),
    secondPanelAction: z.string().min(1, "第二个分镜的 action 不能为空"),
    firstPanelStartFrameDescription: z.string().optional().nullable(),
    secondPanelStartFrameDescription: z.string().optional().nullable(),
});

/**
 * POST /api/episodes/[id]/panels/[panelId]/split
 * Split a panel into two panels
 */
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: episodeId, panelId } = await getRouteParams(params);

        // Verify ownership
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof Response) return authResult;

        // Parse and validate request body
        const body = await request.json();
        const validated = splitPanelSchema.parse(body);

        // Load the original panel
        const originalPanel = await prisma.panel.findFirst({
            where: { id: panelId, episodeId },
        });

        if (!originalPanel) {
            return notFoundResponse("Panel");
        }

        // Perform split in a transaction
        const result = await prisma.$transaction(async (tx) => {
            const originalOrder = originalPanel.order;

            // Copy attributes from original panel (excludes startFrameDescription and shotTimeline*)
            const baseAttributes = copyPanelAttributes(originalPanel);

            // Shift panels to make room for second panel (within transaction)
            const panelsToShift = await tx.panel.findMany({
                where: { episodeId, order: { gte: originalOrder + 1 } },
                select: { id: true, order: true },
            });

            if (panelsToShift.length > 0) {
                await Promise.all(
                    panelsToShift.map((panel) =>
                        tx.panel.update({
                            where: { id: panel.id },
                            data: { order: panel.order + 1 },
                        })
                    )
                );
            }

            // Create first panel (keeps original order)
            const firstPanel = await tx.panel.create({
                data: {
                    ...baseAttributes,
                    episodeId,
                    sceneId: originalPanel.sceneId,
                    order: originalOrder,
                    action: validated.firstPanelAction,
                    startFrameDescription: validated.firstPanelStartFrameDescription ?? originalPanel.startFrameDescription ?? null,
                    // Reset shotTimeline* fields
                    shotTimeline: null,
                    shotTimelinePlanJson: null,
                    shotTimelineGridImageUrl: null,
                    shotTimelineUpdatedAt: null,
                    shotTimelineGridUpdatedAt: null,
                    // Reset generated content
                    imageUrl: null,
                    imageData: null,
                    videoUrl: null,
                    aiVideoUrl: null,
                    // Reset status
                    status: "PENDING",
                    // Reset timeline control
                    timelineStart: null,
                    subtitleInTime: null,
                    subtitleOutTime: null,
                },
            });

            // Create second panel (order = originalOrder + 1)
            const secondPanel = await tx.panel.create({
                data: {
                    ...baseAttributes,
                    episodeId,
                    sceneId: originalPanel.sceneId,
                    order: originalOrder + 1,
                    action: validated.secondPanelAction,
                    startFrameDescription: validated.secondPanelStartFrameDescription ?? null,
                    // Reset shotTimeline* fields
                    shotTimeline: null,
                    shotTimelinePlanJson: null,
                    shotTimelineGridImageUrl: null,
                    shotTimelineUpdatedAt: null,
                    shotTimelineGridUpdatedAt: null,
                    // Reset generated content
                    imageUrl: null,
                    imageData: null,
                    videoUrl: null,
                    aiVideoUrl: null,
                    // Reset status
                    status: "PENDING",
                    // Reset timeline control
                    timelineStart: null,
                    subtitleInTime: null,
                    subtitleOutTime: null,
                },
            });

            // Delete original panel
            await tx.panel.delete({
                where: { id: panelId },
            });

            // Resequence all panel orders (within transaction)
            const allPanels = await tx.panel.findMany({
                where: { episodeId },
                select: { id: true },
                orderBy: { order: "asc" },
            });

            if (allPanels.length > 0) {
                await Promise.all(
                    allPanels.map((panel, index) =>
                        tx.panel.update({
                            where: { id: panel.id },
                            data: { order: index },
                        })
                    )
                );
            }

            return { firstPanel, secondPanel };
        });

        // Fetch the created panels with full relations
        const [firstPanel, secondPanel] = await Promise.all([
            prisma.panel.findUnique({
                where: { id: result.firstPanel.id },
            }),
            prisma.panel.findUnique({
                where: { id: result.secondPanel.id },
            }),
        ]);

        return successResponse({
            firstPanel: firstPanel ?? result.firstPanel,
            secondPanel: secondPanel ?? result.secondPanel,
            message: "分镜拆分成功",
        });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return badRequestResponse(
                `Invalid request: ${error.errors.map((e) => `${e.path.join(".")}: ${e.message}`).join(", ")}`
            );
        }
        return handleApiError(error, "split panel");
    }
}
