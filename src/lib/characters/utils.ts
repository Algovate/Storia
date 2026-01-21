import { VoiceConfig, Character } from "@/types/episode";
import type { Prisma } from "@prisma/client";

// Character from Prisma with related data (as returned from prisma queries with include)
// Note: referenceImages may not include imageData (binary data) for performance
type CharacterWithReferenceImage = Prisma.CharacterGetPayload<{
    include: { 
        referenceImages: {
            select: {
                id: true;
                characterId: true;
                imageUrl: true;
                thumbnailUrl: true;
                imageType: true;
                isConfirmed: true;
                createdAt: true;
                // imageData is excluded for performance
            }
        }
    }
}>;

/**
 * Parse voiceConfig from JSON string
 */
export function parseVoiceConfig(voiceConfigStr: string | null): VoiceConfig | null {
    if (voiceConfigStr) {
        try {
            return JSON.parse(voiceConfigStr) as VoiceConfig;
        } catch (e) {
            console.error("Failed to parse voiceConfig:", e);
        }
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
        voiceConfig: parseVoiceConfig(character.voiceConfig),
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
