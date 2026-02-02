import type { SeriesContext, AnalyzedCharacter, AnalyzedLocation, AnalyzedItem } from "./types";
import type { EpisodeSanitizationConfig, SeriesSanitizationConfig } from "@/types/episode";
import { analyzeResources } from "./resourceAnalysis";

export interface AnalyzeResourcesOptions {
    seriesContext?: SeriesContext;
    sanitizationConfig?: {
        episode?: EpisodeSanitizationConfig | null;
        series?: SeriesSanitizationConfig | null;
    };
}

/**
 * Extract characters from story text
 */
export async function analyzeCharacters(
    storyText: string,
    options?: AnalyzeResourcesOptions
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
 * Extract locations from story text
 */
export async function analyzeLocations(
    storyText: string,
    options?: AnalyzeResourcesOptions
): Promise<AnalyzedLocation[]> {
    const { locations } = await analyzeResources(storyText, {
        seriesContext: options?.seriesContext,
        sanitizationConfig: options?.sanitizationConfig,
        output: {
            includeCharacters: false,
            includeLocations: true,
            includeItems: false,
        },
    });

    return locations;
}

/**
 * Extract items/props from story text
 */
export async function analyzeItems(
    storyText: string,
    options?: AnalyzeResourcesOptions
): Promise<AnalyzedItem[]> {
    const { items } = await analyzeResources(storyText, {
        seriesContext: options?.seriesContext,
        sanitizationConfig: options?.sanitizationConfig,
        output: {
            includeCharacters: false,
            includeLocations: false,
            includeItems: true,
        },
    });

    return items;
}
