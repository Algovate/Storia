import type { SeriesContext, AnalyzedCharacter } from "./types";
import type { EpisodeSanitizationConfig, SeriesSanitizationConfig } from "@/types/episode";
import { analyzeResources } from "./resourceAnalysis";

export interface AnalyzeCharactersOptions {
    seriesContext?: SeriesContext;
    sanitizationConfig?: {
        episode?: EpisodeSanitizationConfig | null;
        series?: SeriesSanitizationConfig | null;
    };
}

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
