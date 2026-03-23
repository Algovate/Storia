/**
 * Shot Creation Module
 *
 * Creates Shot records (atomic narrative units) alongside Panels during story parsing.
 * In the default Layout Engine mode, each Shot maps 1:1 to a Panel.
 *
 * Constraints enforced here (the "Golden Rules"):
 * 1. No Divergence  – a Shot cannot be split across multiple Panels.
 * 2. Scene Lock     – all Shots merged into one Panel share the same sceneId.
 * 3. Unidirectional – Shot.panelId is the foreign key; Panel doesn't own Shots.
 */

import type { Prisma } from "@prisma/client";
import type { ParsedPanel } from "@/lib/types/story";
import { serializeList } from "../utils/serialization";

export interface ShotCreationData {
    /** DB scene id that owns this shot */
    sceneId: string;
    /** The corresponding Panel DB id (1:1 by default) */
    panelId: string;
    /** Order within the scene (0-based) */
    order: number;
    /** The AI-generated panel data that acts as the shot's narrative data */
    panelData: ParsedPanel;
}

/**
 * Batch-create Shot records from the provided shot creation data.
 * Each shot is linked to its pre-created Panel.
 *
 * @param tx   Prisma transaction client
 * @param shots Array of shot creation descriptors
 * @returns Number of shots created
 */
export async function createShots(
    tx: Prisma.TransactionClient,
    shots: ShotCreationData[]
): Promise<number> {
    if (shots.length === 0) return 0;

    const batchData: Prisma.ShotCreateManyInput[] = shots.map(({ sceneId, panelId, order, panelData }) => ({
        sceneId,
        panelId,
        order,
        action: panelData.action,
        dialogue: panelData.dialogue ?? null,
        dialogueSpeakerName: panelData.dialogueSpeakerName ?? null,
        emotion: panelData.emotion ?? null,
        characters: serializeList(panelData.charactersOnScreen),
        itemsOnScreen: serializeList(panelData.itemsOnScreen),
        characterConstraints: panelData.characterConstraints
            ? JSON.stringify(panelData.characterConstraints)
            : null,
        evidenceRefs: serializeList(panelData.evidenceRefs),
        cameraType: panelData.cameraType ?? null,
        cameraAngle: panelData.cameraAngle ?? null,
        estimatedDuration: panelData.estimatedDuration ?? null,
        startFrameDescription: panelData.startFrame?.description ?? null,
    }));

    await tx.shot.createMany({ data: batchData });
    return batchData.length;
}
