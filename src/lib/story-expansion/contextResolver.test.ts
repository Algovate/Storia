import { describe, expect, it } from "vitest";
import type { ParsedChapter, StoryArc } from "@/lib/ai/story/types";
import { resolveExpansionContextReferences, type OutlineBriefForContext } from "./contextResolver";

function createArc(id: string, chapterIds: string[]): StoryArc {
    return {
        id,
        name: `Arc ${id}`,
        description: `Description ${id}`,
        chapterIds,
        suggestedEpisodes: 3,
        status: "planned",
    };
}

function createChapter(id: string, content: string): ParsedChapter {
    return {
        id,
        title: `Chapter ${id}`,
        content,
        wordCount: content.length,
        startLine: 1,
        endLine: 10,
    };
}

describe("resolveExpansionContextReferences", () => {
    const parsedArcs = [createArc("arc-a", ["ch-1", "ch-2"]), createArc("arc-b", ["ch-3", "ch-4"])];
    const parsedChapters = [
        createChapter("ch-1", "A".repeat(320)),
        createChapter("ch-2", "Chapter 2 content"),
        createChapter("ch-3", "Chapter 3 content"),
        createChapter("ch-4", "Chapter 4 content"),
        createChapter("ch-5", "Chapter 5 content"),
    ];

    it("uses brief arc id first when available", () => {
        const brief: OutlineBriefForContext = {
            id: "brief-2",
            episodeNumber: 2,
            arcId: "arc-b",
            sourceChapterIds: null,
        };
        const allBriefs: OutlineBriefForContext[] = [brief];

        const result = resolveExpansionContextReferences({
            brief,
            parsedArcs,
            parsedChapters,
            allBriefs,
        });

        expect(result.matchedArc?.id).toBe("arc-b");
        expect(result.arcSource).toBe("brief_arc_id");
        expect(result.selectedChapterIds).toEqual(["ch-3", "ch-4"]);
        expect(result.chapterSelectionStrategy).toBe("matched_arc_chapters");
    });

    it("falls back to source chapter overlap for arc selection", () => {
        const brief: OutlineBriefForContext = {
            id: "brief-3",
            episodeNumber: 3,
            arcId: null,
            sourceChapterIds: JSON.stringify(["ch-1", "ch-2", "ch-5"]),
        };

        const result = resolveExpansionContextReferences({
            brief,
            parsedArcs,
            parsedChapters,
            allBriefs: [brief],
        });

        expect(result.matchedArc?.id).toBe("arc-a");
        expect(result.arcSource).toBe("source_chapter_overlap");
        expect(result.chapterSelectionStrategy).toBe("brief_source_chapters");
        expect(result.selectedChapterIds).toEqual(["ch-1", "ch-2", "ch-5"]);
    });

    it("falls back to nearest neighbor brief for arc, then uses matched arc chapters", () => {
        const targetBrief: OutlineBriefForContext = {
            id: "brief-6",
            episodeNumber: 6,
            arcId: null,
            sourceChapterIds: null,
        };
        const allBriefs: OutlineBriefForContext[] = [
            { id: "brief-1", episodeNumber: 1, arcId: "arc-a", sourceChapterIds: JSON.stringify(["ch-1"]) },
            { id: "brief-5", episodeNumber: 5, arcId: "arc-b", sourceChapterIds: JSON.stringify(["ch-4"]) },
            targetBrief,
        ];

        const result = resolveExpansionContextReferences({
            brief: targetBrief,
            parsedArcs,
            parsedChapters,
            allBriefs,
        });

        expect(result.matchedArc?.id).toBe("arc-b");
        expect(result.arcSource).toBe("neighbor_brief");
        expect(result.selectedChapterIds).toEqual(["ch-3", "ch-4"]);
        expect(result.chapterSelectionStrategy).toBe("matched_arc_chapters");
    });

    it("falls back to nearest episode chapters when no references exist", () => {
        const brief: OutlineBriefForContext = {
            id: "brief-4",
            episodeNumber: 4,
            arcId: null,
            sourceChapterIds: null,
        };

        const result = resolveExpansionContextReferences({
            brief,
            parsedArcs: [],
            parsedChapters,
            allBriefs: [brief],
        });

        expect(result.matchedArc).toBeUndefined();
        expect(result.arcSource).toBe("none");
        expect(result.selectedChapterIds).toEqual(["ch-4", "ch-5"]);
        expect(result.chapterSelectionStrategy).toBe("episode_number_nearest_chapters");
    });

    it("deduplicates and caps selected chapter ids while returning compact summaries", () => {
        const brief: OutlineBriefForContext = {
            id: "brief-7",
            episodeNumber: 7,
            arcId: null,
            sourceChapterIds: JSON.stringify(["ch-1", "ch-1", "ch-2", "ch-3", "ch-4", "ch-5"]),
        };

        const result = resolveExpansionContextReferences({
            brief,
            parsedArcs,
            parsedChapters,
            allBriefs: [brief],
        });

        expect(result.selectedChapterIds).toEqual(["ch-1", "ch-2", "ch-3", "ch-4"]);
        expect(result.selectedChapters).toHaveLength(4);
        expect(result.selectedChapters[0].summary.length).toBeLessThanOrEqual(283);
        expect(result.selectedChapters[0].summary.endsWith("...")).toBe(true);
    });
});
