import type { ParsedChapter, StoryArc } from "@/lib/ai/story/types";
import type { ArcSourceType, ChapterSelectionStrategy } from "@/types/storyExpansion";
import { normalizeStringArray, parseJsonField } from "./shared";

export interface OutlineBriefForContext {
    id: string;
    episodeNumber: number;
    arcId: string | null;
    sourceChapterIds: unknown;
}

export interface ResolvedChapterReference {
    id: string;
    title: string;
    summary: string;
}

export interface ResolvedExpansionContextReferences {
    matchedArc?: StoryArc;
    arcSource: ArcSourceType;
    selectedChapterIds: string[];
    selectedChapters: ResolvedChapterReference[];
    chapterSelectionStrategy: ChapterSelectionStrategy;
}

interface ResolveExpansionContextParams {
    brief: OutlineBriefForContext;
    parsedArcs: StoryArc[];
    parsedChapters: ParsedChapter[];
    allBriefs: OutlineBriefForContext[];
}

function compactText(value: string, maxLength = 280): string {
    if (!value) return "";
    const compact = value.replace(/\s+/g, " ").trim();
    return compact.length > maxLength ? `${compact.slice(0, maxLength)}...` : compact;
}

function findNearestBrief(
    briefs: OutlineBriefForContext[],
    targetBrief: OutlineBriefForContext,
    matcher: (brief: OutlineBriefForContext) => boolean
): OutlineBriefForContext | undefined {
    return briefs
        .filter((brief) => brief.id !== targetBrief.id && matcher(brief))
        .map((brief) => ({
            brief,
            distance: Math.abs(brief.episodeNumber - targetBrief.episodeNumber),
        }))
        .sort((a, b) => a.distance - b.distance)[0]?.brief;
}

function selectArcContext(
    brief: OutlineBriefForContext,
    parsedArcs: StoryArc[],
    briefSourceChapterIds: string[],
    allBriefs: OutlineBriefForContext[]
): { matchedArc?: StoryArc; arcSource: ArcSourceType } {
    let matchedArc: StoryArc | undefined;
    let arcSource: ArcSourceType = "none";

    if (brief.arcId) {
        matchedArc = parsedArcs.find((arc) => arc.id === brief.arcId);
        if (matchedArc) return { matchedArc, arcSource: "brief_arc_id" };
    }

    if (briefSourceChapterIds.length > 0) {
        matchedArc = parsedArcs
            .map((arc) => ({
                arc,
                overlap: arc.chapterIds?.filter((chapterId) => briefSourceChapterIds.includes(chapterId)).length ?? 0,
            }))
            .sort((a, b) => b.overlap - a.overlap)[0]?.arc;
        if (matchedArc) return { matchedArc, arcSource: "source_chapter_overlap" };
    }

    const neighborWithArc = findNearestBrief(allBriefs, brief, (item) => Boolean(item.arcId));
    if (neighborWithArc?.arcId) {
        matchedArc = parsedArcs.find((arc) => arc.id === neighborWithArc.arcId);
        if (matchedArc) arcSource = "neighbor_brief";
    }

    return { matchedArc, arcSource };
}

function selectChapterContext(params: {
    brief: OutlineBriefForContext;
    parsedChapters: ParsedChapter[];
    briefSourceChapterIds: string[];
    matchedArc?: StoryArc;
    allBriefs: OutlineBriefForContext[];
}): { selectedChapterIds: string[]; chapterSelectionStrategy: ChapterSelectionStrategy } {
    const { brief, parsedChapters, briefSourceChapterIds, matchedArc, allBriefs } = params;
    let selectedChapterIds: string[] = [];
    let chapterSelectionStrategy: ChapterSelectionStrategy = "none";

    if (briefSourceChapterIds.length > 0) {
        selectedChapterIds = briefSourceChapterIds;
        chapterSelectionStrategy = "brief_source_chapters";
    } else if (matchedArc?.chapterIds?.length) {
        selectedChapterIds = matchedArc.chapterIds;
        chapterSelectionStrategy = "matched_arc_chapters";
    } else {
        const neighborWithSource = findNearestBrief(allBriefs, brief, (item) => Boolean(item.sourceChapterIds));
        const neighborSourceIds = normalizeStringArray(
            parseJsonField<unknown[]>(neighborWithSource?.sourceChapterIds)
        );

        if (neighborSourceIds.length > 0) {
            selectedChapterIds = neighborSourceIds;
            chapterSelectionStrategy = "neighbor_brief_chapters";
        } else if (parsedChapters.length > 0) {
            const anchorIndex = Math.min(Math.max(brief.episodeNumber - 1, 0), parsedChapters.length - 1);
            selectedChapterIds = [parsedChapters[anchorIndex], parsedChapters[anchorIndex + 1]]
                .filter((chapter): chapter is ParsedChapter => Boolean(chapter))
                .map((chapter) => chapter.id);
            chapterSelectionStrategy = "episode_number_nearest_chapters";
        }
    }

    return {
        selectedChapterIds: Array.from(new Set(selectedChapterIds)).slice(0, 4),
        chapterSelectionStrategy,
    };
}

export function resolveExpansionContextReferences({
    brief,
    parsedArcs,
    parsedChapters,
    allBriefs,
}: ResolveExpansionContextParams): ResolvedExpansionContextReferences {
    const briefSourceChapterIds = normalizeStringArray(parseJsonField<unknown[]>(brief.sourceChapterIds));
    const chapterMap = new Map(parsedChapters.map((chapter) => [chapter.id, chapter]));
    const { matchedArc, arcSource } = selectArcContext(brief, parsedArcs, briefSourceChapterIds, allBriefs);
    const { selectedChapterIds, chapterSelectionStrategy } = selectChapterContext({
        brief,
        parsedChapters,
        briefSourceChapterIds,
        matchedArc,
        allBriefs,
    });

    const selectedChapters = selectedChapterIds
        .map((chapterId) => chapterMap.get(chapterId))
        .filter((chapter): chapter is ParsedChapter => Boolean(chapter))
        .map((chapter) => ({
            id: chapter.id,
            title: chapter.title,
            summary: compactText(chapter.content),
        }));

    return {
        matchedArc,
        arcSource,
        selectedChapterIds,
        selectedChapters,
        chapterSelectionStrategy,
    };
}
