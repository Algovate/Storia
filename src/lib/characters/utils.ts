import { VoiceConfig, Character } from "@/types/episode";
import type { Prisma } from "@prisma/client";

// Character from Prisma with related data (as returned from prisma queries with include)
type CharacterWithReferenceImage = Prisma.CharacterGetPayload<{
    include: { referenceImages: true }
}>;

/**
 * Convert legacy voiceId to voiceConfig for backward compatibility
 */
export function voiceIdToVoiceConfig(voiceId: string): VoiceConfig {
    return {
        voiceId,
    };
}

/**
 * Parse voiceConfig from JSON string, or convert voiceId if present
 */
export function parseVoiceConfig(voiceConfigStr: string | null, voiceId: string | null): VoiceConfig | null {
    if (voiceConfigStr) {
        try {
            return JSON.parse(voiceConfigStr) as VoiceConfig;
        } catch (e) {
            console.error("Failed to parse voiceConfig:", e);
        }
    }
    // Backward compatibility: use voiceId if voiceConfig is not present
    if (voiceId) {
        return voiceIdToVoiceConfig(voiceId);
    }
    return null;
}

/**
 * Transform character from database to API response format
 * Parses voiceConfig JSON string to object
 */
export function transformCharacter(character: CharacterWithReferenceImage): Character {
    return {
        ...character,
        description: character.description ?? null,
        personality: character.personality ?? null,
        voiceConfig: parseVoiceConfig(character.voiceConfig, character.voiceId),
    };
}

/**
 * Transform array of characters from database to API response format
 */
export function transformCharacters(characters: CharacterWithReferenceImage[]): Character[] {
    return characters.map(transformCharacter);
}


/**
 * Create a fallback character object for when no character is found
 */
export function createFallbackCharacter(name: string): Character {
    return {
        id: 'unknown',
        episodeId: 'unknown',
        name: name,
        appearance: '',
        clothing: '',
        colors: '',
        isMain: false,
        personality: null,
        description: null,
        voiceConfig: { voiceId: "Puck" }
    };
}
