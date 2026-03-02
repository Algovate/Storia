import type {
    CharacterForExpansion,
    EpisodeBriefForExpansion,
    ItemForExpansion,
    LocationForExpansion,
    SeriesContextForExpansion,
    StoryExpansionContext,
} from "@/lib/ai/storyExpander";
import type { ResolvedExpansionContextReferences } from "@/lib/story-expansion/contextResolver";
import type { StoryExpansionContextUsage } from "@/types/storyExpansion";
import { parseJsonField } from "./shared";

interface SeriesCharacterInput {
    name: string;
    description: string | null;
    appearance: string | null;
    clothing: string | null;
    personality: string | null;
    gender: string | null;
}

interface SeriesLocationInput {
    name: string;
    description: string | null;
    setting: string | null;
    mood: string | null;
}

interface SeriesItemInput {
    name: string;
    description: string | null;
    category: string | null;
}

interface SeriesExpansionInput {
    name: string;
    description: string | null;
    stylePreset: string | null;
    toneGuideline: string | null;
    terminology: unknown;
    targetDuration: number | null;
    characters: SeriesCharacterInput[];
    locations: SeriesLocationInput[];
    items: SeriesItemInput[];
}

interface BriefExpansionInput {
    episodeNumber: number;
    title: string | null;
    synopsis: string;
    goal: string | null;
    hook: string | null;
    cliffhanger: string | null;
    focusCharacters: unknown;
}

interface BuildStoryExpansionPayloadParams {
    series: SeriesExpansionInput;
    brief: BriefExpansionInput;
    resolvedContext: ResolvedExpansionContextReferences;
    previousEpisodeSummary?: string;
    targetWordCount?: number;
    includeContext: boolean;
    customInstructions?: unknown;
}

function normalizeInstructions(value: unknown): string | undefined {
    if (typeof value !== "string") return undefined;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
}

export function buildStoryExpansionPayload({
    series,
    brief,
    resolvedContext,
    previousEpisodeSummary,
    targetWordCount,
    includeContext,
    customInstructions,
}: BuildStoryExpansionPayloadParams): {
    expansionContext: StoryExpansionContext;
    usedContext: StoryExpansionContextUsage;
} {
    const seriesContext: SeriesContextForExpansion = {
        name: series.name,
        description: series.description || undefined,
        stylePreset: series.stylePreset || undefined,
        toneGuideline: series.toneGuideline || undefined,
        terminology: parseJsonField<string[]>(series.terminology) ?? undefined,
    };

    const characters: CharacterForExpansion[] = series.characters.map((char) => ({
        name: char.name,
        description: char.description || "",
        appearance: char.appearance || undefined,
        clothing: char.clothing || undefined,
        personality: char.personality || undefined,
        gender: char.gender || undefined,
    }));

    const locations: LocationForExpansion[] = series.locations.map((loc) => ({
        name: loc.name,
        description: loc.description || "",
        setting: loc.setting || undefined,
        mood: loc.mood || undefined,
    }));

    const items: ItemForExpansion[] = series.items.map((item) => ({
        name: item.name,
        description: item.description || "",
        category: item.category || undefined,
    }));

    const briefContext: EpisodeBriefForExpansion = {
        episodeNumber: brief.episodeNumber,
        title: brief.title || undefined,
        synopsis: brief.synopsis,
        goal: brief.goal || undefined,
        hook: brief.hook || undefined,
        cliffhanger: brief.cliffhanger || undefined,
        focusCharacters: parseJsonField<string[]>(brief.focusCharacters) ?? undefined,
    };

    const normalizedInstructions = normalizeInstructions(customInstructions);
    const contextChapters = includeContext ? resolvedContext.selectedChapters : [];
    const effectiveTargetWordCount =
        targetWordCount || (series.targetDuration ? (series.targetDuration * 100) / 60 : 1000);

    const expansionContext: StoryExpansionContext = {
        series: seriesContext,
        brief: briefContext,
        characters,
        locations,
        items,
        previousEpisodeSummary,
        targetWordCount: effectiveTargetWordCount,
        arc: resolvedContext.matchedArc
            ? {
                id: resolvedContext.matchedArc.id,
                name: resolvedContext.matchedArc.name,
                description: resolvedContext.matchedArc.description,
            }
            : undefined,
        chapters: contextChapters,
        customInstructions: normalizedInstructions,
    };

    const usedContext: StoryExpansionContextUsage = {
        previousEpisode: previousEpisodeSummary,
        characters: characters.map((character) => character.name),
        locations: locations.map((location) => location.name),
        items: items.map((item) => item.name),
        arc: resolvedContext.matchedArc
            ? {
                id: resolvedContext.matchedArc.id,
                name: resolvedContext.matchedArc.name,
                source: resolvedContext.arcSource,
            }
            : null,
        chapters: contextChapters.map((chapter) => ({
            id: chapter.id,
            title: chapter.title,
            summary: chapter.summary,
        })),
        chapterSelectionStrategy: includeContext ? resolvedContext.chapterSelectionStrategy : "none",
        customInstructionsApplied: Boolean(normalizedInstructions),
    };

    return { expansionContext, usedContext };
}
