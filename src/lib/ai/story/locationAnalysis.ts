import type { SeriesContext, AnalyzedLocation, BaseAnalyzeOptions } from "./types";
import { analyzeResources } from "./resourceAnalysis";

export type AnalyzeLocationsOptions = BaseAnalyzeOptions;

/**
 * Extract locations from story text
 */
export async function analyzeLocations(
    storyText: string,
    options?: AnalyzeLocationsOptions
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
