
import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { getProjectId, handleApiError, successResponse, badRequestResponse } from "@/lib/apiUtils";
import { resequencePanelOrders } from "@/lib/panelUtils";
import { z } from "zod";

const createPanelSchema = z.object({
    sceneId: z.string().optional(),
    order: z.number().int().min(0),
    imageUrl: z.string().optional(), // Allow relative paths like /uploads/...
    action: z.string().optional(), // Optional action description
    sourcePanelId: z.string().optional(), // Copy attributes from this panel
});

// POST /api/projects/[id]/panels - Create a new panel
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const projectId = await getProjectId(params);
        const body = await request.json();

        const validated = createPanelSchema.parse(body);

        // 1. If sourcePanelId provided, load it to copy attributes
        let sourcePanel = null;
        if (validated.sourcePanelId) {
            sourcePanel = await prisma.panel.findUnique({
                where: { id: validated.sourcePanelId }
            });
        }

        // 2. If sceneId is not provided, use source panel's scene or find first scene
        let sceneId = validated.sceneId || sourcePanel?.sceneId;

        if (!sceneId) {
            // Find appropriate scene through Story relation
            const firstScene = await prisma.scene.findFirst({
                where: {
                    story: { projectId }
                },
                orderBy: { order: 'asc' }
            });
            if (firstScene) sceneId = firstScene.id;
        }

        if (!sceneId) {
            return badRequestResponse("No scenes found in project. Please create a scene first.");
        }

        // 3. Shift panels with order >= newOrder
        await prisma.panel.updateMany({
            where: {
                projectId,
                order: { gte: validated.order }
            },
            data: {
                order: { increment: 1 }
            }
        });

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
                projectId,
                sceneId,
                order: validated.order,
                imageUrl: validated.imageUrl,
                action: validated.action || sourcePanel?.action || "New Panel",
                emotion: sourcePanel?.emotion || null,
                dialogue: sourcePanel?.dialogue || null,
                cameraType: sourcePanel?.cameraType || "medium_shot",
                cameraMotion: sourcePanel?.cameraMotion || "static",
                transitionType: sourcePanel?.transitionType || "cut",
                videoDuration: sourcePanel?.videoDuration || 4,
                status: validated.imageUrl ? "APPROVED" : "PENDING",
                // Copy sound design
                soundDesignSpec: sourcePanel?.soundDesignSpec || null,
                bgmMood: sourcePanel?.bgmMood || null,
                previousPanelId: validated.sourcePanelId || null,
            }
        });

        // 5. Smart Dialogue Splitting (Post-Creation Adjustment)
        if (sourcePanel?.dialogue && sourcePanel.dialogue.length > 30) {
            const fullText = sourcePanel.dialogue;
            const midPoint = Math.floor(fullText.length / 2);

            // Priority 1: Sentence Endings (Strong Pause)
            // Splitting here is safest for TTS as it's a natural breath point.
            const majorPunctuationRegex = /[。！？!?]/g;

            // Priority 2: Clause Endings (Weak Pause) - only used if no major punctuation found near middle
            const minorPunctuationRegex = /[，；,;]/g;

            let match;
            let bestSplitIndex = -1;
            let minDistance = Infinity;
            let splitType: 'major' | 'minor' = 'minor';

            // First pass: Check for major punctuation
            while ((match = majorPunctuationRegex.exec(fullText)) !== null) {
                const distance = Math.abs(match.index - midPoint);
                if (distance < minDistance) {
                    minDistance = distance;
                    bestSplitIndex = match.index;
                    splitType = 'major';
                }
            }

            // Second pass: If no good major split found (e.g. too far from middle), try minor
            // Threshold: if closest major split is more than 30% away from center, look for minor
            if (minDistance > fullText.length * 0.3) {
                let minorMinDistance = Infinity;
                let minorBestSplitIndex = -1;

                while ((match = minorPunctuationRegex.exec(fullText)) !== null) {
                    const distance = Math.abs(match.index - midPoint);
                    if (distance < minorMinDistance) {
                        minorMinDistance = distance;
                        minorBestSplitIndex = match.index;
                    }
                }

                // If we found a better-placed minor split, use it
                if (minorBestSplitIndex !== -1 && minorMinDistance < minDistance) {
                    bestSplitIndex = minorBestSplitIndex;
                    splitType = 'minor';
                }
            }

            if (bestSplitIndex > 5 && bestSplitIndex < fullText.length - 5) {
                let firstHalf = fullText.substring(0, bestSplitIndex + 1);
                let secondHalf = fullText.substring(bestSplitIndex + 1);

                // Check for speaker prefix (e.g. "Arthur: ")
                const speakerMatch = fullText.match(/^([^:：]+)[:：]/);
                const speakerPrefix = speakerMatch ? speakerMatch[0] : "";

                // TTS Optimization: Add ellipses to hint continuity if splitting at a minor pause
                if (splitType === 'minor') {
                    // Check if it's Chinese context based on punctuation
                    const isChinese = /[，。！？]/.test(fullText);
                    const ellipsis = isChinese ? "……" : "...";

                    // Modify first half end
                    firstHalf += ellipsis;
                    // Modify second half start
                    // If we have a speaker prefix, put the ellipsis AFTER the prefix
                    if (speakerPrefix) {
                        secondHalf = speakerPrefix + ellipsis + secondHalf;
                    } else {
                        secondHalf = ellipsis + secondHalf;
                    }
                } else if (speakerPrefix) {
                    // Start of a new sentence (major split), but we still need to preserve attribution
                    // Prepend the speaker name to the second half so it's assigned to the right character
                    secondHalf = speakerPrefix + secondHalf;
                }

                await prisma.panel.update({
                    where: { id: sourcePanel.id },
                    data: { dialogue: firstHalf }
                });

                await prisma.panel.update({
                    where: { id: panel.id },
                    data: { dialogue: secondHalf }
                });

                panel.dialogue = secondHalf;
            }
        }

        await resequencePanelOrders(projectId);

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

