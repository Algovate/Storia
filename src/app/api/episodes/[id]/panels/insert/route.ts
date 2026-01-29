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
import { generateGapPanels } from "@/lib/ai/story/panelGeneration";
import { copyPanelAttributes } from "@/lib/panels/utils";

const insertPanelSchema = z.object({
    anchorPanelId: z.string().min(1),
    position: z.enum(["before", "after"]),
    count: z.number().int().min(1).max(5).default(1),
    targetPanelId: z.string().optional(), // For "between" context
});

/**
 * POST /api/episodes/[id]/panels/insert
 * Insert new AI-generated panels based on context
 */
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: episodeId } = await getRouteParams(params);

        // Verify ownership
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof Response) return authResult;

        // Parse and validate request body
        const body = await request.json();
        const validated = insertPanelSchema.parse(body);

        // Load anchor panel
        const anchorPanel = await prisma.panel.findFirst({
            where: { id: validated.anchorPanelId, episodeId },
            include: { scene: true },
        });

        if (!anchorPanel) {
            return notFoundResponse("Anchor Panel");
        }

        // Determine insertion point and context
        let prevPanel = null;
        let nextPanel = null;

        if (validated.position === "after") {
            prevPanel = anchorPanel;
            // Try to find the next panel
            const currentOrder = anchorPanel.order;
            nextPanel = await prisma.panel.findFirst({
                where: { episodeId, order: { gt: currentOrder } },
                orderBy: { order: "asc" },
            });
        } else {
            // position === "before"
            nextPanel = anchorPanel;
            const currentOrder = anchorPanel.order;
            prevPanel = await prisma.panel.findFirst({
                where: { episodeId, order: { lt: currentOrder } },
                orderBy: { order: "desc" },
            });
        }

        // Load context data (story summary, characters from episode)
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                story: true,
                characters: true,
            },
        });

        // Simplified mapping for context
        const characters = episode?.characters.map(c => ({
            name: c.name,
            description: c.description || "",
            appearance: c.appearance,
        })) as any[];

        const storySummary = episode?.story?.storySummary || episode?.story?.rawText;

        // Generate Actions
        const newActions = await generateGapPanels({
            prevAction: prevPanel?.action,
            nextAction: nextPanel?.action,
            count: validated.count,
            storyContext: storySummary || undefined,
            characters: characters,
            sanitizationConfig: {
                episode: null,
                series: null
            }
        });

        if (newActions.length === 0) {
            return badRequestResponse("Failed to generate any panel actions.");
        }

        // Insert logic in transaction
        const result = await prisma.$transaction(async (tx) => {
            // Determine start order for new panels
            let insertionOrderStart = 0;

            if (validated.position === "after") {
                insertionOrderStart = anchorPanel.order + 1;
            } else {
                insertionOrderStart = anchorPanel.order;
            }

            // Shift existing panels
            // If inserting 'count' panels at 'insertionOrderStart', we need to shift everything >= insertionOrderStart by 'count'
            // Also invalidate their absolute timeline start time since the timeline has changed
            await tx.panel.updateMany({
                where: {
                    episodeId,
                    order: { gte: insertionOrderStart }
                },
                data: {
                    order: { increment: validated.count },
                    timelineStart: null,
                }
            });

            // Create new panels
            const newPanels = [];
            for (let i = 0; i < newActions.length; i++) {
                const item = newActions[i];
                const order = insertionOrderStart + i;

                // Copy base attributes from anchor (like sceneId, visual style, etc.)
                const baseAttributes = copyPanelAttributes(anchorPanel);

                // Prepare shot timeline JSON if available
                let shotTimelinePlanJson = null;
                if (item.shotTimelinePlan) {
                    try {
                        shotTimelinePlanJson = JSON.stringify(item.shotTimelinePlan);
                    } catch (e) {
                        console.warn("Failed to stringify shotTimelinePlan", e);
                    }
                }

                const panel = await tx.panel.create({
                    data: {
                        ...baseAttributes,
                        episodeId,
                        sceneId: anchorPanel.sceneId,
                        order: order,
                        action: item.action,
                        startFrameDescription: item.startFrameDescription || null,
                        shotTimelinePlanJson: shotTimelinePlanJson,

                        // Reset generated fields
                        imageUrl: null,
                        imageData: null,
                        videoUrl: null,
                        aiVideoUrl: null,
                        status: "PENDING",
                        shotTimeline: null, // Legacy simple timeline string
                        shotTimelineGridImageUrl: null,
                        shotTimelineUpdatedAt: item.shotTimelinePlan ? new Date() : null,
                        shotTimelineGridUpdatedAt: null,
                        timelineStart: null,
                    }
                });
                newPanels.push(panel);
            }

            return newPanels;
        });

        return successResponse({
            newPanels: result,
            message: `Successfully inserted ${result.length} panels.`
        });

    } catch (error) {
        if (error instanceof z.ZodError) {
            return badRequestResponse(
                `Invalid request: ${error.errors.map((e) => `${e.path.join(".")}: ${e.message}`).join(", ")}`
            );
        }
        return handleApiError(error, "insert panels");
    }
}
