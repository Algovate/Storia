/**
 * Panel Creation Module
 * 
 * Handles batch creation of panels during story parsing.
 * Note: Shot timelines are now generated separately using the unified generateShotTimelinePlan function.
 */

import type { Prisma } from "@prisma/client";
import type { ParsedPanel } from "@/lib/types/story";
import { serializeList } from "../utils/serialization";

export interface PanelCreationData {
    sceneId: string;
    panelData: ParsedPanel;
    order: number;
}

export interface CreatedPanel {
    id: string;
    order: number;
    sceneId: string | null;
    action: string;
    emotion?: string | null;
    cameraMotion?: string | null;
    cameraType?: string | null;
    focalLength?: string | null;
    dialogue?: string | null;
    dialogueSpeakerName?: string | null;
    charactersOnScreen?: string | null;
    targetVideoDuration?: number | null;
}

/**
 * Create panels in batch (after scenes have been created)
 * 
 * @returns Array of created panel IDs and their data (for shot timeline generation)
 */
export async function createPanels(
    tx: Prisma.TransactionClient,
    episodeId: string,
    panelsData: PanelCreationData[],
    narrationPreference: "auto" | "low" | "none"
): Promise<{ count: number; panels: CreatedPanel[] }> {
    if (panelsData.length === 0) {
        return { count: 0, panels: [] };
    }

    const batchPanelsData: Prisma.PanelCreateManyInput[] = panelsData.map(({ sceneId, panelData, order }) => {
        // Ensure dialogue and narration are mutually exclusive
        const dialogue = panelData.dialogue || null;
        const dialogueSpeakerName = panelData.dialogueSpeakerName || null;


        const sf = panelData.startFrame;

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
            dialogueSpeakerName,

            targetVideoDuration: panelData.estimatedDuration || 10,
            transitionType: "cut",
            cameraMotion: "static",
            charactersOnScreen: serializeList(panelData.charactersOnScreen),
            itemsOnScreen: serializeList(panelData.itemsOnScreen),
            characterConstraints: panelData.characterConstraints
                ? JSON.stringify(panelData.characterConstraints)
                : null,
            promptConstraints: panelData.promptConstraints
                ? JSON.stringify(panelData.promptConstraints)
                : null,
            startFrameDescription: sf?.description ?? null,
            timeOfDay: sf?.timeOfDay ?? null,
            focalLength: sf?.focalLength ?? null,
            depthOfField: sf?.depthOfField ?? null,
            // Shot timeline fields are now null - will be generated separately
            shotTimeline: null,
            shotTimelinePlanJson: null,
            status: "PENDING"
        };
    });

    await tx.panel.createMany({
        data: batchPanelsData
    });

    // Fetch created panels to return their IDs and data
    const createdPanels = await tx.panel.findMany({
        where: {
            episodeId,
            order: { in: panelsData.map(p => p.order) }
        },
        select: {
            id: true,
            order: true,
            sceneId: true,
            action: true,
            emotion: true,
            cameraMotion: true,
            cameraType: true,
            focalLength: true,
            dialogue: true,
            dialogueSpeakerName: true,
            charactersOnScreen: true,
            targetVideoDuration: true,
        },
        orderBy: { order: "asc" }
    });

    // Validate that all created panels have sceneId (data consistency check)
    const panelsWithoutSceneId = createdPanels.filter(p => p.sceneId === null);
    if (panelsWithoutSceneId.length > 0) {
        const { logger } = await import("@/lib/infra/logger");
        logger.warn(
            `[PanelCreator] Created ${panelsWithoutSceneId.length}/${createdPanels.length} panels without sceneId. ` +
            `Panel IDs: ${panelsWithoutSceneId.map(p => p.id).join(', ')}. ` +
            `This may indicate a data consistency issue. Expected sceneId from panelsData.`
        );
    }

    return {
        count: panelsData.length,
        panels: createdPanels.map((p): CreatedPanel => ({
            id: p.id,
            order: p.order,
            sceneId: p.sceneId,
            action: p.action,
            emotion: p.emotion,
            cameraMotion: p.cameraMotion,
            cameraType: p.cameraType,
            focalLength: p.focalLength,
            dialogue: p.dialogue,
            dialogueSpeakerName: p.dialogueSpeakerName,
            charactersOnScreen: p.charactersOnScreen,
            targetVideoDuration: p.targetVideoDuration,
        }))
    };
}
