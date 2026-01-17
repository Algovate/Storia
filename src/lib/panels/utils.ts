/**
 * Panel utility functions for common panel operations
 */

import prisma from "../infra/db";
import type { Panel } from "@prisma/client";

/**
 * Check if a panel has an image
 */
export function panelHasImage(panel: {
    imageUrl?: string | null;
}): boolean {
    return !!panel.imageUrl;
}

/**
 * Update episode status based on panel approval status
 * Sets episode to DONE if all panels are APPROVED, otherwise VERIFYING
 */
export async function updateEpisodeStatusFromPanels(episodeId: string): Promise<void> {
    const allPanels = await prisma.panel.findMany({
        where: { episodeId },
    });

    const allApproved = allPanels.every((p) => p.status === "APPROVED");

    await prisma.episode.update({
        where: { id: episodeId },
        data: { status: allApproved ? "DONE" : "VERIFYING" },
    });
}

/**
 * Re-sequence panel orders to be contiguous starting from 0.
 * Prevents gaps after deletes/inserts.
 */
export async function resequencePanelOrders(episodeId: string): Promise<void> {
    const panels = await prisma.panel.findMany({
        where: { episodeId },
        orderBy: { order: "asc" },
        select: { id: true },
    });

    if (panels.length === 0) return;

    await prisma.$transaction(
        panels.map((panel, index) =>
            prisma.panel.update({
                where: { id: panel.id },
                data: { order: index },
            })
        )
    );
}

/**
 * Build manual approval error message
 * Appends manual approval note to existing error message if present
 */
export function buildManualApprovalMessage(existingMessage?: string | null): string {
    const manualApprovalNote = "✅ 手动批准通过一致性检查";

    if (existingMessage) {
        return `${existingMessage} | ${manualApprovalNote}`;
    }

    return manualApprovalNote;
}

/**
 * Validate if a panel can be manually approved
 * Returns error message if validation fails, null if valid
 */
export function validatePanelForManualApproval(panel: Panel): string | null {
    if (!panelHasImage(panel)) {
        return "Cannot approve panel without an image. Please generate an image first.";
    }

    if (panel.status === "APPROVED") {
        return "Panel is already approved";
    }

    // Constraint removed: Allow approving FAILED panels if they have an image (checked above)
    // if (panel.status === "FAILED") {
    //     return "Cannot approve a panel that failed to generate. Please regenerate the panel first.";
    // }

    return null;
}

/**
 * Resolve the scene ID for a new panel.
 * Uses provided sceneId, or source panel's sceneId, or the first scene in the episode.
 */
export async function resolveSceneId(
    episodeId: string,
    providedSceneId?: string,
    sourcePanelSceneId?: string | null
): Promise<string | null> {
    if (providedSceneId) return providedSceneId;
    if (sourcePanelSceneId) return sourcePanelSceneId;

    const firstScene = await prisma.scene.findFirst({
        where: {
            story: { episodeId }
        },
        orderBy: { order: 'asc' }
    });

    return firstScene ? firstScene.id : null;
}

/**
 * Increment the order of panels starting from a given order index.
 * Used when inserting a new panel in the middle of a sequence.
 */
export async function shiftPanelOrders(
    episodeId: string,
    startOrder: number
): Promise<void> {
    await prisma.panel.updateMany({
        where: {
            episodeId,
            order: { gte: startOrder }
        },
        data: {
            order: { increment: 1 }
        }
    });
}

/**
 * Panel statistics for UI display
 */
export interface PanelStatistics {
    generatedCount: number;
    panelsWithAudio: number;
    panelsWithVideo: number;
    panelsWithSfx: number;
}

/**
 * Calculate statistics for a list of panels
 */
export function calculatePanelStatistics(panels: Array<{
    imageUrl?: string | null;
    status?: string | null;
    audioUrl?: string | null;
    videoUrl?: string | null;
    soundDesignSpec?: unknown;
}>): PanelStatistics {
    const generatedCount = panels.filter((p) => p.imageUrl || p.status === "APPROVED").length;
    const panelsWithAudio = panels.filter((p) => p.audioUrl).length;
    const panelsWithVideo = panels.filter((p) => p.videoUrl).length;

    const panelsWithSfx = panels.filter((p) => {
        try {
            if (!p.soundDesignSpec) return false;
            const spec = typeof p.soundDesignSpec === 'string'
                ? JSON.parse(p.soundDesignSpec)
                : p.soundDesignSpec;

            // Check for BGM or SFX with trackId
            const hasBgm = spec.bgm?.trackId && spec.bgm.action === 'start';
            const hasSfx = spec.soundEffects?.some((s: { trackId?: string }) => s.trackId);
            return hasBgm || hasSfx;
        } catch {
            return false;
        }
    }).length;

    return {
        generatedCount,
        panelsWithAudio,
        panelsWithVideo,
        panelsWithSfx,
    };
}

/**
 * Serialize panel for save operation
 * Extracts only the fields that should be persisted to the DB
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function serializePanelForSave(panel: any) {
    return {
        action: panel.action,
        evidenceRefs: panel.evidenceRefs,
        evidenceNote: panel.evidenceNote,
        shotReason: panel.shotReason,
        charactersOnScreen: panel.charactersOnScreen,
        characterConstraints: panel.characterConstraints,
        promptConstraints: panel.promptConstraints,
        emotion: panel.emotion,
        cameraType: panel.cameraType,
        cameraAngle: panel.cameraAngle,
        fxConfig: panel.fxConfig,
        dialogue: panel.dialogue,
        soundDesignSpec: typeof panel.soundDesignSpec === 'object' && panel.soundDesignSpec !== null
            ? JSON.stringify(panel.soundDesignSpec)
            : panel.soundDesignSpec,
        // Video config
        videoDuration: panel.videoDuration,
        targetVideoDuration: panel.targetVideoDuration,
        durationLocked: panel.durationLocked,
        cameraMotion: panel.cameraMotion,
        transitionType: panel.transitionType,
        // Advanced Video
        motionPrompt: panel.motionPrompt,
        negativePrompt: panel.negativePrompt,
        // Timeline
        timelineStart: panel.timelineStart,
        subtitleInTime: panel.subtitleInTime,
        subtitleOutTime: panel.subtitleOutTime,
    };
}


