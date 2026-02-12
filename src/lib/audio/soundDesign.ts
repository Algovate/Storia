/**
 * Sound Design utilities and constants
 * Implements sound design system according to PRD-0.5
 */

import { Character, VoiceConfig, SoundDesignSpec } from "@/types/episode";
import { getVoiceNameForCharacter } from "@/lib/voice/recommendation";
import { recommendVoiceParameters } from "@/lib/voice/parameterRecommendation";
import { recommendNarrationVoiceConfig } from "@/lib/voice/narrationRecommendation";
import { transformCharacter } from "@/lib/characters/utils";
import { planSpeechTimeline } from "@/lib/audio/speechTimeline";
import { normalizeTime } from "@/lib/audio/timelineUtils";
import type { Prisma } from "@prisma/client";
import type { TTSEngine } from "@/hooks/useTTSEngine";
import { getDefaultVoiceForEngine } from '@/lib/adapters/tts/engineUtils'; // Client-safe utils





// ============================================================================
// Type Definitions
// ============================================================================

/**
 * Character from Prisma with related data (as returned from prisma queries with include)
 */
type CharacterWithReferenceImage = Prisma.CharacterGetPayload<{
    include: {
        defaultForm: true
    }
}>;

// ============================================================================
// Voice Line Utilities
// ============================================================================

/**
 * Create voice line spec from character and panel emotion
 * Supports Panel-level emotion override
 * Uses intelligent parameter recommendation to fill in missing voice config parameters
 */
export function createVoiceLineSpec(
    character: Character,
    panelEmotion?: string
): SoundDesignSpec['voiceLine'] {
    // Get base config or create empty config with recommended voiceId
    const baseConfig: VoiceConfig = character.voiceConfig || {
        voiceId: getVoiceNameForCharacter(character),
    };

    // Intelligently recommend missing parameters
    const recommendedConfig = recommendVoiceParameters(character, baseConfig);

    return {
        characterId: character.id,
        voiceConfig: recommendedConfig,
        emotionOverride: panelEmotion || undefined,
    };
}

/**
 * Apply emotion to text (add emotional particles/words)
 * This is a simple implementation - can be enhanced with more sophisticated logic
 */
export function applyEmotionToText(
    text: string,
    emotion: string
): string {
    if (!emotion) return text;

    const emotionMap: Record<string, { prefix?: string; suffix?: string }> = {
        excited: { prefix: "啊，" },
        surprised: { prefix: "什么？！" },
        sad: { suffix: "..." },
        angry: { prefix: "哼！" },
        happy: { suffix: "～" },
    };

    const emotionConfig = emotionMap[emotion.toLowerCase()];
    if (!emotionConfig) return text;

    let result = text;
    if (emotionConfig.prefix && !result.startsWith(emotionConfig.prefix)) {
        result = `${emotionConfig.prefix}${result}`;
    }
    if (emotionConfig.suffix && !result.endsWith(emotionConfig.suffix)) {
        result = `${result}${emotionConfig.suffix}`;
    }

    return result;
}

/**
 * Get effective voice config for a panel
 * Merges character's default config with panel-level overrides
 * Uses intelligent parameter recommendation to fill in missing parameters
 */
export function getEffectiveVoiceConfig(
    character: Character,
    panelSoundDesign?: SoundDesignSpec | null
): VoiceConfig {
    // Start with character's voice config or create base config
    const baseConfig: VoiceConfig = character.voiceConfig || {
        voiceId: getVoiceNameForCharacter(character),
    };

    // Apply panel-level overrides if present
    let finalConfig: VoiceConfig;
    if (panelSoundDesign?.voiceLine?.voiceConfig) {
        finalConfig = {
            ...baseConfig,
            ...panelSoundDesign.voiceLine.voiceConfig,
        };
    } else {
        finalConfig = baseConfig;
    }

    // Intelligently recommend missing parameters
    return recommendVoiceParameters(character, finalConfig, null);
}

/**
 * Find character from dialogue text by speaker name
 */
export function findCharacterFromDialogue<T extends { name: string }>(
    text: string,
    characters: T[]
): T | null {
    const match = text.match(/^([^:：]+)[:：]/);
    if (!match) return null;

    const speakerName = match[1].trim();
    const lowerSpeaker = speakerName.toLowerCase();

    // 1. Exact match
    let character = characters.find(c => c.name === speakerName);
    if (character) return character;

    // 2. Case-insensitive match
    character = characters.find(c => c.name.toLowerCase() === lowerSpeaker);
    if (character) return character;

    // 3. Starts-with match (e.g. Speaker "John" matches Character "John Smith")
    // Only if speaker name is at least 2 chars to avoid matching initials too aggressively
    if (lowerSpeaker.length >= 2) {
        character = characters.find(c => c.name.toLowerCase().startsWith(lowerSpeaker));
        if (character) return character;
    }

    // 4. Reverse Contains match (e.g. Speaker "Young Pilot" matches Character "Pilot")
    // Useful when story parser adds adjectives to speaker names
    if (lowerSpeaker.length >= 2) {
        // Sort characters by name length (descending) to match longest possible name first
        // e.g. if we have "Pilot" and "Young Pilot", and speaker is "Young Pilot", we want "Young Pilot"
        const sortedChars = [...characters].sort((a, b) => b.name.length - a.name.length);

        for (const char of sortedChars) {
            const charName = char.name.toLowerCase();
            // Character name must be at least 2 chars to avoid matching single letters
            if (charName.length >= 2 && lowerSpeaker.includes(charName)) {
                return char;
            }
        }
    }

    // 5. Forward Contains match (e.g. Speaker "Pilot" matches Character "Young Pilot")
    // Useful when dialogue uses a shorthand for the character
    if (lowerSpeaker.length >= 2) {
        // Here we might have multiple matches (e.g. "Pilot" matches "Young Pilot" and "Old Pilot")
        // We'll return the first one found, which is better than nothing.
        // Or we could prefer "Ends With" (e.g. "Young Pilot" ends with "Pilot")
        const char = characters.find(c => c.name.toLowerCase().includes(lowerSpeaker));
        if (char) return char;
    }

    // 6. Search in description/background (for aliases like "Scarface" -> "疤脸" in bio)
    if (lowerSpeaker.length >= 2) {
        // We cast to any to access description/background safely if T allows it (Character does)
        const char = characters.find(c => {
            const anyC = c as any;
            const desc = (anyC.description || "").toLowerCase();
            const bg = (anyC.background || "").toLowerCase();
            const role = (anyC.storyRole || "").toLowerCase();

            return desc.includes(lowerSpeaker) || bg.includes(lowerSpeaker) || role.includes(lowerSpeaker);
        });
        if (char) return char;
    }

    return null;
}

/**
 * Determine voice configuration and emotion for audio generation
 * Priority: soundDesignSpec.voiceLine > provided voiceId > character detection > default
 * 
 * @param soundDesignSpec - Parsed sound design spec from panel
 * @param providedVoiceId - Optional voice ID provided in request
 * @param panelEmotion - Panel emotion
 * @param textToSpeak - Text to speak (for character detection)
 * @param characters - Available characters
 * @returns Voice config and emotion
 */
export function determineVoiceConfig(
    soundDesignSpec: ReturnType<typeof parseSoundDesignSpec>,
    providedVoiceId: string | undefined,
    panelEmotion: string | null,
    textToSpeak: string | null,
    characters: CharacterWithReferenceImage[],
    ttsEngine?: TTSEngine
): { voiceConfig: VoiceConfig; emotion: string | null } {
    // 1. Identify Target Character (Who is speaking?)
    // Priority: Dialogue Text > Spec (if no text match)
    const characterFromText = textToSpeak ? findCharacterFromDialogue(textToSpeak, characters) : null;
    const characterFromSpec = soundDesignSpec?.voiceLine?.characterId
        ? characters.find(c => c.id === soundDesignSpec.voiceLine!.characterId)
        : null;

    // The active character context for parameter recommendation
    const activeCharacter = characterFromText || characterFromSpec;

    // 2. Resolve Base Voice Configuration
    let baseConfig: VoiceConfig;
    let source: 'override' | 'spec' | 'character' | 'default';

    if (providedVoiceId) {
        // Priority 1: Manual Override
        baseConfig = { voiceId: providedVoiceId };
        source = 'override';
    } else if (soundDesignSpec?.voiceLine?.voiceConfig &&
        (!characterFromText || soundDesignSpec.voiceLine.characterId === characterFromText.id)) {
        // Priority 2: Sound Design Spec
        // Only use spec if it matches the text-detected character (or if no character was detected in text)
        // This prevents stale specs from overriding fresh dialogue parsing
        baseConfig = soundDesignSpec.voiceLine.voiceConfig;
        source = 'spec';
    } else if (activeCharacter?.voiceConfig) {
        // Priority 3: Character Default Config
        try {
            // Prisma returns string, need to parse
            baseConfig = typeof activeCharacter.voiceConfig === 'string'
                ? JSON.parse(activeCharacter.voiceConfig)
                : activeCharacter.voiceConfig;
            source = 'character';
        } catch {
            console.warn("Invalid voiceConfig JSON for character", activeCharacter.id);
            // Need to transform character first because getVoiceNameForCharacter expects Domain Character
            const charToTransform = { ...activeCharacter };
            const transformed = transformCharacter(charToTransform as unknown as CharacterWithReferenceImage);
            baseConfig = { voiceId: getVoiceNameForCharacter(transformed) };
            source = 'character';
        }
    } else if (activeCharacter) {
        // Priority 4: Character Found (derive default name)
        const charToTransform = { ...activeCharacter };
        const transformedCharacter = transformCharacter(charToTransform as unknown as CharacterWithReferenceImage);
        baseConfig = { voiceId: getVoiceNameForCharacter(transformedCharacter) };
        source = 'character';
    } else {
        // Priority 5: System Default (engine-aware)
        baseConfig = { voiceId: getDefaultVoiceForEngine(ttsEngine || 'minimax') };
        source = 'default';
    }

    // 3. Determine Emotion
    // Spec overrides panel emotion ONLY if the source was 'spec' (explicit design)
    // Otherwise fallback to panel emotion
    const specEmotion = soundDesignSpec?.voiceLine?.emotionOverride;
    const emotion = (source === 'spec' && specEmotion) ? specEmotion : (panelEmotion || null);

    // 4. Enhance with Parameter Recommendations
    // Only possible if we have a character profile to base usage on
    let finalConfig = baseConfig;
    if (activeCharacter) {

        const charToTransform = { ...activeCharacter };
        const transformed = transformCharacter(charToTransform as unknown as CharacterWithReferenceImage);
        finalConfig = recommendVoiceParameters(transformed, baseConfig, null);
    }

    return {
        voiceConfig: finalConfig,
        emotion
    };
}





// ============================================================================
// Panel Data Helpers
// ============================================================================





// ============================================================================
// Sound Design Spec Utilities
// ============================================================================

/**
 * Parse sound design spec from JSON string or return object if already parsed
 * Accepts both string (from DB) and parsed object (from API)
 */
export function parseSoundDesignSpec(spec: string | SoundDesignSpec | null | undefined): SoundDesignSpec | null {
    if (!spec) return null;

    // If already parsed (object), return directly
    if (typeof spec === 'object') {
        return spec;
    }

    // If string, parse it
    if (spec.trim() === "") return null;
    try {
        return JSON.parse(spec) as SoundDesignSpec;
    } catch (error) {
        console.error("Failed to parse soundDesignSpec:", error);
        return null;
    }
}

/**
 * Serialize sound design spec to JSON string
 */
export function serializeSoundDesignSpec(spec: SoundDesignSpec | null): string | null {
    if (!spec) return null;
    try {
        return JSON.stringify(spec);
    } catch (error) {
        console.error("Failed to serialize soundDesignSpec:", error);
        return null;
    }
}

// ============================================================================
// Default Values
// ============================================================================

const DEFAULT_VIDEO_DURATION = 5.0;

/**
 * Create default sound design spec for a panel
 */
export function createDefaultSoundDesignSpec(
    panel: {
        action: string;
        emotion?: string | null;
        actionSemantic?: string | null;
        videoDuration?: number | null;
        order?: number;
        narration?: string | null;
        dialogue?: string | null;
    },
    characterOrCharacters?: Character | Character[] | null,
    sceneMood?: string | null,
    styleDetail?: string | null,
    stylePreset?: string | null,
    ttsEngine?: TTSEngine
): SoundDesignSpec {
    const duration = panel.videoDuration || DEFAULT_VIDEO_DURATION;

    const spec: SoundDesignSpec = {};

    // Determine if this panel has narration
    const hasNarration = false;

    // Audio System V2: Plan Speech Timeline
    const characters = Array.isArray(characterOrCharacters)
        ? characterOrCharacters
        : (characterOrCharacters ? [characterOrCharacters] : []);

    // Resolve main character for legacy voiceLine (if array passed)
    let mainCharacter: Character | null = !Array.isArray(characterOrCharacters) ? (characterOrCharacters || null) : null;
    if (!mainCharacter && characters.length > 0 && panel.dialogue) {
        const found = findCharacterFromDialogue(panel.dialogue, characters as any[]);
        if (found) mainCharacter = found as Character; // Cast assuming findCharacter returns compatible type (it does)
    }

    // Voice line from character (only if not narration)
    if (mainCharacter && !hasNarration) {
        spec.voiceLine = createVoiceLineSpec(mainCharacter, panel.emotion || undefined);
    }

    // Narration configuration (if narration exists)
    if (hasNarration) {
        spec.narration = {
            voiceConfig: recommendNarrationVoiceConfig(styleDetail, stylePreset, undefined, ttsEngine),
            emotionOverride: undefined, // Narration typically has no emotion
            volume: 1.0, // Default full volume
        };
    }



    spec.speechTracks = planSpeechTimeline(
        { ...panel, soundDesignSpec: spec }, // Pass spec so it sees narration config we just added
        characters,
        styleDetail,
        stylePreset
    );

    // Calculate estimated total duration from tracks
    if (spec.speechTracks && spec.speechTracks.length > 0) {
        const lastTrack = spec.speechTracks[spec.speechTracks.length - 1];
        spec.totalDuration = normalizeTime(lastTrack.startTime) + normalizeTime(lastTrack.duration) + 0.5; // + padding
    }



    return spec;
}
