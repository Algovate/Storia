import type { Character, SoundDesignSpec, Episode } from "@/types/episode";
import type { Character as PrismaCharacter } from "@prisma/client";
import { parseVoiceConfig } from "@/lib/characters/utils";
import {
    createDefaultSoundDesignSpec,
    parseSoundDesignSpec,
    serializeSoundDesignSpec,
} from "@/lib/audio/soundDesign";
import prisma from "@/lib/db";
import { logDirectorAudit } from "@/lib/audit/directorAudit";

/**
 * Panel subset needed for sound design analysis
 */
export interface PanelForAnalysis {
    id: string;
    order: number;
    action: string;
    emotion: string | null;
    actionSemantic: string | null;
    videoDuration: number | null;
    narration: string | null;
    dialogue: string | null;
    soundDesignSpec: string | null;
    scene: {
        mood: string | null;
    } | null;
}

/**
 * Extract character from dialogue line
 * Matches patterns like "Character: dialogue" or "Character：dialogue"
 */
export function extractCharacterFromDialogue(
    dialogue: string | null,
    characters: PrismaCharacter[]
): Character | null {
    if (!dialogue) return null;

    const match = dialogue.match(/^([^:：]+)[:：]/);
    if (!match) return null;

    const speakerName = match[1].trim();
    const prismaCharacter = characters.find((c) => c.name === speakerName);
    if (!prismaCharacter) return null;

    // Transform Prisma character to Character type (parse voiceConfig)
    return {
        ...prismaCharacter,
        voiceConfig: parseVoiceConfig(
            prismaCharacter.voiceConfig as string | null,
            prismaCharacter.voiceId
        ),
    };
}

/**
 * Merge sound design specs (preserve manual edits)
 * Strategy: Keep existing values, add new suggestions that don't conflict
 */
export function mergeSoundDesignSpecs(
    existing: SoundDesignSpec | null,
    suggested: SoundDesignSpec
): SoundDesignSpec {
    // Merge sound effects: keep existing, add new suggestions that don't conflict
    const existingEffectTypes = new Set(existing?.soundEffects?.map((e) => e.type) || []);
    const newEffects =
        suggested.soundEffects?.filter((effect) => !existingEffectTypes.has(effect.type)) || [];

    return {
        ...suggested,
        // Preserve existing voiceLine if manually set
        voiceLine: existing?.voiceLine || suggested.voiceLine,
        // Preserve existing narration if manually set
        narration: existing?.narration || suggested.narration,
        // Merge sound effects
        soundEffects: [...(existing?.soundEffects || []), ...newEffects],
        // Use existing BGM if set, otherwise use inferred
        bgm: existing?.bgm || suggested.bgm,
    };
}

/**
 * Analyze a single panel and generate sound design spec
 */
export async function analyzePanelSoundDesign(
    panel: PanelForAnalysis,
    characters: PrismaCharacter[],
    episode: Pick<Episode, "styleDetail" | "stylePreset" | "id">
): Promise<{
    panelId: string;
    order: number;
    soundDesignSpec: SoundDesignSpec;
}> {
    const startTime = performance.now();
    const character = extractCharacterFromDialogue(panel.dialogue, characters);
    const existingSpec = parseSoundDesignSpec(panel.soundDesignSpec);

    const newSpec = createDefaultSoundDesignSpec(
        {
            action: panel.action,
            emotion: panel.emotion,
            actionSemantic: panel.actionSemantic,
            videoDuration: panel.videoDuration || 5.0,
            order: panel.order,
            narration: panel.narration,
            dialogue: panel.dialogue,
        },
        character || undefined,
        panel.scene?.mood || undefined,
        episode.styleDetail || null,
        episode.stylePreset || null
    );

    const mergedSpec = mergeSoundDesignSpecs(existingSpec, newSpec);

    // Update panel with new spec
    const serialized = serializeSoundDesignSpec(mergedSpec);
    await prisma.panel.update({
        where: { id: panel.id },
        data: { soundDesignSpec: serialized },
    });

    const durationMs = performance.now() - startTime;

    // Audit Log, since episode is passed partially, we need to ensure we have episodeId
    // The calling function `analyzePanelsSynchronously` passes episode which likely has ID, 
    // but the type definition strictly picks styleDetail/stylePreset.
    // We updated the type definition above to include 'id'.
    if (episode.id) {
        logDirectorAudit({
            episodeId: episode.id,
            panelId: panel.id,
            type: "AudioDirector",
            action: "sound_design_spec_generation",
            input: {
                action: panel.action,
                emotion: panel.emotion,
                sceneMood: panel.scene?.mood,
                existingSpec
            },
            output: mergedSpec,
            metadata: {
                method: "rule_based",
                durationMs: Math.round(durationMs)
            }
        });
    }

    return {
        panelId: panel.id,
        order: panel.order,
        soundDesignSpec: mergedSpec,
    };
}

/**
 * Analyze multiple panels synchronously
 */
export async function analyzePanelsSynchronously(
    panels: PanelForAnalysis[],
    characters: PrismaCharacter[],
    episode: Pick<Episode, "styleDetail" | "stylePreset" | "id">
) {
    const results = await Promise.all(
        panels.map((panel) => analyzePanelSoundDesign(panel, characters, episode))
    );

    return {
        analyzed: results.length,
        results,
    };
}
