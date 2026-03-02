import { expandBriefToStory, generateEpisodeSummary } from "@/lib/ai/storyExpander";
import type { ParsedChapter, StoryArc } from "@/lib/ai/story/types";
import { buildStoryExpansionPayload, findBriefForSeries, findOutlineForExpansion, findPreviousEpisodeContext, findSeriesForExpansion, parseJsonField, resolveExpansionContextReferences } from "@/lib/story-expansion";
import type { OutlineBriefForContext } from "@/lib/story-expansion";

interface ExpandStoryServiceOptions {
    seriesId: string;
    briefId: string;
    targetWordCount?: number;
    includeContext?: boolean;
    customInstructions?: unknown;
}

type ExpandStoryServiceResult =
    | {
        ok: true;
        data: {
            rawText: string;
            wordCount: number;
            estimatedDuration: number;
            usedContext: ReturnType<typeof buildStoryExpansionPayload>["usedContext"];
            analysis?: {
                hook: string;
                cliffhanger: string;
                highPoints: string[];
            };
        };
    }
    | {
        ok: false;
        status: 404 | 500;
        error: string;
    };

async function getPreviousEpisodeSummary(seriesId: string, episodeNumber: number, includeContext: boolean) {
    if (!includeContext || episodeNumber <= 1) return undefined;
    const previousContext = await findPreviousEpisodeContext(seriesId, episodeNumber);

    if (previousContext.rawText) {
        try {
            return await generateEpisodeSummary(previousContext.rawText);
        } catch (error) {
            console.error("Failed to generate previous episode summary:", error);
            return undefined;
        }
    }

    if (previousContext.synopsis) return `前集梗概：${previousContext.synopsis}`;
    return undefined;
}

export async function expandStoryForBrief({
    seriesId,
    briefId,
    targetWordCount,
    includeContext = true,
    customInstructions,
}: ExpandStoryServiceOptions): Promise<ExpandStoryServiceResult> {
    const brief = await findBriefForSeries(briefId, seriesId);
    if (!brief) {
        return {
            ok: false,
            status: 404,
            error: "Episode brief not found",
        };
    }

    const outline = await findOutlineForExpansion(brief.outlineId);
    const series = await findSeriesForExpansion(seriesId);
    if (!series) {
        return {
            ok: false,
            status: 404,
            error: "Series not found",
        };
    }

    try {
        const parsedArcs = parseJsonField<StoryArc[]>(outline?.parsedArcs) ?? [];
        const parsedChapters = parseJsonField<ParsedChapter[]>(outline?.parsedChapters) ?? [];
        const allBriefs = (outline?.episodeBriefs ?? []) as OutlineBriefForContext[];

        const contextBrief: OutlineBriefForContext = {
            id: brief.id,
            episodeNumber: brief.episodeNumber,
            arcId: brief.arcId ?? null,
            sourceChapterIds: brief.sourceChapterIds,
        };
        const resolvedContext = resolveExpansionContextReferences({
            brief: contextBrief,
            parsedArcs,
            parsedChapters,
            allBriefs,
        });

        const previousEpisodeSummary = await getPreviousEpisodeSummary(seriesId, brief.episodeNumber, includeContext);
        const { expansionContext, usedContext } = buildStoryExpansionPayload({
            series,
            brief,
            resolvedContext,
            previousEpisodeSummary,
            targetWordCount,
            includeContext,
            customInstructions,
        });

        const result = await expandBriefToStory(expansionContext);
        return {
            ok: true,
            data: {
                rawText: result.rawText,
                wordCount: result.wordCount,
                estimatedDuration: result.estimatedDuration,
                usedContext,
                analysis: result.analysis,
            },
        };
    } catch (error) {
        return {
            ok: false,
            status: 500,
            error: error instanceof Error ? error.message : "Failed to expand story",
        };
    }
}
