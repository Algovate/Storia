
import prisma from "@/lib/db";
import { parseSoundDesignSpec, serializeSoundDesignSpec, createDefaultSoundDesignSpec } from "@/lib/audio/soundDesign";
import { SoundDesignSpec, Character } from "@/types/episode";

/**
 * Result of ensureSpeechTracks
 */
export interface ProvisionResult {
    spec: SoundDesignSpec | null;
    created: boolean;
    updated: boolean;
}

/**
 * Ensure speech tracks exist for a panel.
 * If missing, auto-generates them using V2 sound design logic (multi-track splitting).
 * Updates the panel in the database if new tracks are created.
 * 
 * @param panel - The panel object (must include episode with characters and scene)
 * @param panelId - Panel ID
 * @returns ProvisionResult
 */
export async function ensureSpeechTracks(
    panel: {
        id: string;
        soundDesignSpec?: string | object | null;
        action: string;
        emotion?: string | null;
        actionSemantic?: string | null;
        videoDuration?: number | null;
        order: number;
        narration?: string | null;
        dialogue?: string | null;
        scene?: { mood?: string | null } | null;
        episode?: {
            characters?: Character[]; // Prisma characters
            styleDetail?: string | null;
            stylePreset?: string | null;
        } | null;
    },
    panelId: string = panel.id
): Promise<ProvisionResult> {
    let spec = parseSoundDesignSpec(panel.soundDesignSpec as any);

    // If speechTracks already exist, return them
    // Check for V2 tracks (non-empty array)
    if (spec?.speechTracks && spec.speechTracks.length > 0) {
        return { spec, created: false, updated: false };
    }

    console.log(`[Audio Provisioning] Missing V2 speech tracks for panel ${panelId}, auto-generating...`);

    try {
        // Create default sound design spec with speech tracks using V2 logic
        const newSpec = createDefaultSoundDesignSpec(
            {
                action: panel.action,
                emotion: panel.emotion,
                actionSemantic: panel.actionSemantic,
                videoDuration: panel.videoDuration,
                order: panel.order,
                narration: panel.narration,
                dialogue: panel.dialogue
            },
            panel.episode?.characters || [],
            panel.scene?.mood || null,
            panel.episode?.styleDetail || null,
            panel.episode?.stylePreset || null
        );

        // If still no speech tracks after generation (e.g. no dialogue/narration), return null spec or empty spec
        if (!newSpec.speechTracks || newSpec.speechTracks.length === 0) {
            // It might be valid to have no tracks if there is no text.
            // But we treat it as "nothing created" for purpose of "success" usually?
            // Actually return the spec but with created=true if we made a spec?
            // createDefaultSoundDesignSpec returns a spec anyway.

            // If the original spec was null, we should probably save this empty/basic spec?
            // But usually we care about speechTracks.

            // Let's merge with existing spec to preserve other fields if any
        }

        // Merge with existing logic
        const mergedSpec = {
            ...(spec || {}),
            ...newSpec,
            speechTracks: newSpec.speechTracks // Prefer new tracks
        };

        // Update the panel with the new spec
        await prisma.panel.update({
            where: { id: panelId },
            data: {
                soundDesignSpec: serializeSoundDesignSpec(mergedSpec)
            }
        });

        return { spec: mergedSpec, created: true, updated: true };

    } catch (error) {
        console.error(`[Audio Provisioning] Failed to auto-generate V2 spec for panel ${panelId}:`, error);
        // Return existing spec as fallback
        return { spec, created: false, updated: false };
    }
}
