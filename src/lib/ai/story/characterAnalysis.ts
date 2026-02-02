import type { SeriesContext, AnalyzedCharacter, BaseAnalyzeOptions } from "./types";
import { analyzeResources } from "./resourceAnalysis";

export type AnalyzeCharactersOptions = BaseAnalyzeOptions;

/**
 * Extract characters from story text
 */
export async function analyzeCharacters(
    storyText: string,
    options?: AnalyzeCharactersOptions
): Promise<AnalyzedCharacter[]> {
    const { characters } = await analyzeResources(storyText, {
        seriesContext: options?.seriesContext,
        sanitizationConfig: options?.sanitizationConfig,
        output: {
            includeCharacters: true,
            includeLocations: false,
            includeItems: false,
        },
    });

    return characters;
}

/**
 * Analyze a specific character by name from story text.
 * Uses the same batch logical engine for consistency.
 */
export async function analyzeCharacter(
    storyText: string,
    characterName: string,
    options?: AnalyzeCharactersOptions
): Promise<AnalyzedCharacter> {
    const analysisOptions = {
        ...options,
        characterHints: options?.characterHints || [characterName]
    };
    const characters = await analyzeCharacters(storyText, analysisOptions);

    // Find the best match
    const match = characters.find(c =>
        c.name.toLowerCase() === characterName.toLowerCase() ||
        c.name.includes(characterName) ||
        characterName.includes(c.name)
    );

    if (match) return match;

    // Fallback if not found in batch results
    return {
        name: characterName,
        description: "",
        appearance: "",
        clothing: "",
        colors: "",
        gender: "unknown",
        ageRange: "unknown",
        personality: null,
        storyRole: "supporting",
    };
}
