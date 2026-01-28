import { VoiceConfig, Character } from "@/types/episode";
import type { Prisma } from "@prisma/client";

// Character from Prisma with related data (as returned from prisma queries with include)
type CharacterWithReferenceImage = any; // Deprecated, using any to avoid errors during refactor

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
 * Shims referenceImages from defaultForm for backward compatibility
 */
export function transformCharacter(character: any): Character {
    const result: Character = {
        ...character,
        description: character.description ?? null,
        personality: character.personality ?? null,
        voiceConfig: parseVoiceConfig(character.voiceConfig),
    };



    // Add forms if they exist (forms may not be loaded in all queries)
    if ('forms' in character && character.forms !== undefined && character.forms !== false && Array.isArray(character.forms)) {
        result.forms = character.forms as Character['forms'];
    }

    return result;
}

/**
 * Transform array of characters from database to API response format
 */
export function transformCharacters(characters: any[]): Character[] {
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

/**
 * Identify characters on screen based on panel annotations or text heuristic
 * @param panel Panel object with action, dialogue, narration, and charactersOnScreen fields
 * @param availableCharacters List of available characters to potentially find
 * @returns Array of unique Character objects found on screen
 */
export function identifyCharactersOnScreen<T extends { name: string }>(
    panel: {
        action?: string | null;
        dialogue?: string | null;
        narration?: string | null;
        charactersOnScreen?: string | null;
    },
    availableCharacters: T[]
): T[] {
    let foundCharacters: T[] = [];

    // Priority 1: Use explicit panel annotation if available
    if (panel.charactersOnScreen) {
        try {
            const parsed = JSON.parse(panel.charactersOnScreen);
            if (Array.isArray(parsed) && parsed.length > 0) {
                foundCharacters = availableCharacters.filter(c => parsed.includes(c.name));
            }
        } catch (e) {
            console.warn("Failed to parse charactersOnScreen:", e);
        }
    }

    // Priority 2: Heuristic (Name match in Action or Dialogue)
    // Only used if no explicit characters were found
    if (foundCharacters.length === 0) {
        const textToAnalyze = [
            panel.action,
            panel.dialogue,
            panel.narration
        ].filter(Boolean).join(" ").toLowerCase();

        foundCharacters = availableCharacters.filter(c =>
            textToAnalyze.includes(c.name.toLowerCase())
        );
    }

    // Deduplicate by name (just in case)
    const uniqueMap = new Map<string, T>();
    foundCharacters.forEach(c => uniqueMap.set(c.name, c));

    return Array.from(uniqueMap.values());
}
