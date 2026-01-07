
import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { getEpisodeId, handleApiError, successResponse, badRequestResponse } from "@/lib/apiUtils";
import { resequencePanelOrders, resolveSceneId, shiftPanelOrders } from "@/lib/panels/utils";
import { z } from "zod";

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
        const body = await request.json();

        const validated = createPanelSchema.parse(body);

        // 1. If sourcePanelId provided, load it to copy attributes
        let sourcePanel = null;
        if (validated.sourcePanelId) {
            sourcePanel = await prisma.panel.findUnique({
                where: { id: validated.sourcePanelId }
            });
        }

        // 2. Resolve Scene ID
        const sceneId = await resolveSceneId(episodeId, validated.sceneId, sourcePanel?.sceneId);

        if (!sceneId) {
            return badRequestResponse("No scenes found in episode. Please create a scene first.");
        }

        // 3. Shift panels with order >= newOrder
        await shiftPanelOrders(episodeId, validated.order);

        // 3.5 If we have a source panel, we should force its transitionType to "cut".
        // Rationale: The new panel starts with the source panel's end frame. 
        // This means the transition is a perfect visual match (time continuity).
        // Therefore, we shouldn't attempt to fade/dissolve FROM the source panel TO the new panel.
        if (validated.sourcePanelId) {
            await prisma.panel.update({
                where: { id: validated.sourcePanelId },
                data: { transitionType: "cut" }
            });
        }

        // 4. Create the new panel, copying attributes from source if available
        const panel = await prisma.panel.create({
            data: {
                episodeId,
                sceneId,
                order: validated.order,
                imageUrl: validated.imageUrl,
                action: validated.action || sourcePanel?.action || "New Panel",
                evidenceRefs: sourcePanel?.evidenceRefs || null,
                evidenceNote: sourcePanel?.evidenceNote || null,
                shotReason: sourcePanel?.shotReason || null,
                charactersOnScreen: sourcePanel?.charactersOnScreen || null,
                characterConstraints: sourcePanel?.characterConstraints || null,
                promptConstraints: sourcePanel?.promptConstraints || null,
                emotion: sourcePanel?.emotion || null,
                dialogue: sourcePanel?.dialogue || null,
                cameraType: sourcePanel?.cameraType || "medium_shot",
                cameraMotion: sourcePanel?.cameraMotion || "static",
                transitionType: sourcePanel?.transitionType || "cut",
                videoDuration: sourcePanel?.videoDuration || 4,
                durationLocked: sourcePanel?.durationLocked || false,
                status: validated.imageUrl ? "APPROVED" : "PENDING",
                // Copy sound design
                soundDesignSpec: sourcePanel?.soundDesignSpec || null,
                bgmMood: sourcePanel?.bgmMood || null,
                previousPanelId: validated.sourcePanelId || null,
                chainType: validated.sourcePanelId ? "CONTINUATION" : null,
            }
        });

        // 5. Smart Dialogue Splitting (Post-Creation Adjustment)
        if (sourcePanel && panel) {
            const { splitDialogueForContinuation } = await import("@/lib/story/dialogueSplitter");
            await splitDialogueForContinuation(sourcePanel, panel);
        }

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
