import type { SeriesContext, AnalyzedItem } from "./types";
import { analyzeResources } from "./resourceAnalysis";

export interface AnalyzeItemsOptions {
    seriesContext?: SeriesContext;
}

export async function analyzeItems(
    storyText: string,
    options?: AnalyzeItemsOptions
): Promise<AnalyzedItem[]> {
    const { items } = await analyzeResources(storyText, {
        seriesContext: options?.seriesContext,
        output: {
            includeCharacters: false,
            includeLocations: false,
            includeItems: true,
        },
    });

    return items;
}
