/**
 * Panel Creation Module
 * 
 * Handles batch creation of panels during story parsing.
 */

import { Prisma } from "@prisma/client";
import { ParsedPanel } from "@/lib/types/story";
import { serializeList } from "../utils/serialization";
import { formatShotTimeline } from "@/lib/video/shotTimelineFormatter";
import { normalizePhasesFromParsedPanel } from "@/lib/video/utils/phaseNormalizer";

export interface PanelCreationData {
    sceneId: string;
    panelData: ParsedPanel;
    order: number;
}

/**
 * Create panels in batch (after scenes have been created)
 */
export async function createPanels(
    tx: Prisma.TransactionClient,
    episodeId: string,
    panelsData: PanelCreationData[],
    narrationPreference: "auto" | "low" | "none"
): Promise<number> {
    if (panelsData.length === 0) {
        return 0;
    }

    const batchPanelsData: Prisma.PanelCreateManyInput[] = panelsData.map(({ sceneId, panelData, order }) => {
        // Ensure dialogue and narration are mutually exclusive
        const dialogue = panelData.dialogue || null;
        const narration = (!dialogue && panelData.narration && narrationPreference !== "none")
            ? panelData.narration
            : null;

        return {
            episodeId,
            sceneId,
            order,
            action: panelData.action,
            evidenceRefs: serializeList(panelData.evidenceRefs),
            shotReason: panelData.shotReason || null,
            emotion: panelData.emotion,
            cameraType: panelData.cameraType,
            cameraAngle: panelData.cameraAngle || "eye-level",
            rhythmTag: "normal",
            dialogue,
            narration,
            targetVideoDuration: panelData.estimatedDuration || 10,
            transitionType: "cut",
            cameraMotion: "static",
            charactersOnScreen: serializeList(panelData.charactersOnScreen),
            characterConstraints: panelData.characterConstraints
                ? JSON.stringify(panelData.characterConstraints)
                : null,
            promptConstraints: panelData.promptConstraints
                ? JSON.stringify(panelData.promptConstraints)
                : null,
            // Map structured shot timeline to both fields
            shotTimeline: panelData.shotTimeline && panelData.shotTimeline.length > 0
                ? formatShotTimeline(normalizePhasesFromParsedPanel(panelData.shotTimeline))
                : null,
            shotTimelinePlanJson: panelData.shotTimeline
                ? JSON.stringify({
                    phases: normalizePhasesFromParsedPanel(panelData.shotTimeline),
                    phaseCount: panelData.shotTimeline.length,
                    reasoning: "Generated during story parsing"
                })
                : null,
            status: "PENDING"
        };
    });

    await tx.panel.createMany({
        data: batchPanelsData
    });

    return panelsData.length;
}
