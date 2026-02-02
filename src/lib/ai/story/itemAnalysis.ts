import type { SeriesContext, AnalyzedItem, BaseAnalyzeOptions } from "./types";
import { analyzeResources } from "./resourceAnalysis";

export type AnalyzeItemsOptions = BaseAnalyzeOptions;

/**
 * Extract items/props from story text
 */
export async function analyzeItems(
    storyText: string,
    options?: AnalyzeItemsOptions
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
