import { describe, expect, it } from "vitest";
import type { StoryArc } from "@/lib/ai/story/types";
import type { ResolvedExpansionContextReferences } from "./contextResolver";
import { buildStoryExpansionPayload } from "./contextBuilder";

function createResolvedContext(overrides?: Partial<ResolvedExpansionContextReferences>): ResolvedExpansionContextReferences {
    const matchedArc: StoryArc = {
        id: "arc-1",
        name: "Arc 1",
        description: "Arc description",
        chapterIds: ["ch-1", "ch-2"],
        suggestedEpisodes: 2,
        status: "planned",
    };

    return {
        matchedArc,
        arcSource: "brief_arc_id",
        selectedChapterIds: ["ch-1", "ch-2"],
        selectedChapters: [
            { id: "ch-1", title: "Chapter 1", summary: "Summary 1" },
            { id: "ch-2", title: "Chapter 2", summary: "Summary 2" },
        ],
        chapterSelectionStrategy: "matched_arc_chapters",
        ...overrides,
    };
}

describe("buildStoryExpansionPayload", () => {
    const series = {
        name: "Series A",
        description: "Series description",
        stylePreset: "cinematic",
        toneGuideline: "dark",
        terminology: JSON.stringify(["foo", "bar"]),
        targetDuration: 120,
        characters: [{ name: "Alice", description: "Hero", appearance: null, clothing: null, personality: null, gender: null }],
        locations: [{ name: "Town", description: "Main town", setting: null, mood: null }],
        items: [{ name: "Sword", description: "Old sword", category: null }],
    };

    const brief = {
        episodeNumber: 3,
        title: "Episode 3",
        synopsis: "Episode synopsis",
        goal: null,
        hook: null,
        cliffhanger: null,
        focusCharacters: JSON.stringify(["Alice"]),
    };

    it("builds expansion context and used context with includeContext enabled", () => {
        const result = buildStoryExpansionPayload({
            series,
            brief,
            resolvedContext: createResolvedContext(),
            previousEpisodeSummary: "前集梗概",
            targetWordCount: 1600,
            includeContext: true,
            customInstructions: "  强化冲突节奏  ",
        });

        expect(result.expansionContext.targetWordCount).toBe(1600);
        expect(result.expansionContext.chapters).toHaveLength(2);
        expect(result.expansionContext.customInstructions).toBe("强化冲突节奏");
        expect(result.usedContext.chapters).toHaveLength(2);
        expect(result.usedContext.chapterSelectionStrategy).toBe("matched_arc_chapters");
        expect(result.usedContext.customInstructionsApplied).toBe(true);
        expect(result.usedContext.arc?.source).toBe("brief_arc_id");
    });

    it("drops chapter context and instructions when includeContext is false", () => {
        const result = buildStoryExpansionPayload({
            series,
            brief,
            resolvedContext: createResolvedContext(),
            previousEpisodeSummary: "前集梗概",
            includeContext: false,
            customInstructions: "   ",
        });

        expect(result.expansionContext.chapters).toEqual([]);
        expect(result.expansionContext.customInstructions).toBeUndefined();
        expect(result.usedContext.chapters).toEqual([]);
        expect(result.usedContext.chapterSelectionStrategy).toBe("none");
        expect(result.usedContext.customInstructionsApplied).toBe(false);
    });

    it("falls back to duration-derived target word count", () => {
        const result = buildStoryExpansionPayload({
            series: { ...series, targetDuration: 60 },
            brief,
            resolvedContext: createResolvedContext({ matchedArc: undefined, arcSource: "none" }),
            includeContext: true,
        });

        expect(result.expansionContext.targetWordCount).toBe(100);
        expect(result.usedContext.arc).toBeNull();
    });
});
