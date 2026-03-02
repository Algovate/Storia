export type ChapterSelectionStrategy =
    | "none"
    | "brief_source_chapters"
    | "matched_arc_chapters"
    | "neighbor_brief_chapters"
    | "episode_number_nearest_chapters";

export type ArcSourceType = "brief_arc_id" | "source_chapter_overlap" | "neighbor_brief" | "none";

export interface StoryExpansionOptions {
    targetWordCount?: number;
    includeContext?: boolean;
    customInstructions?: string;
}

export interface StoryNarrativeAnalysis {
    hook: string;
    cliffhanger: string;
    highPoints: string[];
}

export interface StoryExpansionContextUsage {
    previousEpisode?: string;
    characters: string[];
    locations: string[];
    items: string[];
    arc?: {
        id: string;
        name: string;
        source: ArcSourceType;
    } | null;
    chapters: Array<{ id: string; title: string; summary: string }>;
    chapterSelectionStrategy: ChapterSelectionStrategy;
    customInstructionsApplied: boolean;
}

export interface StoryExpansionResultPayload {
    rawText: string;
    wordCount: number;
    estimatedDuration: number;
    usedContext?: StoryExpansionContextUsage;
    analysis?: StoryNarrativeAnalysis;
}

export interface StoryExpansionResult {
    success: boolean;
    rawText?: string;
    wordCount?: number;
    estimatedDuration?: number;
    error?: string;
    usedContext?: StoryExpansionContextUsage;
    analysis?: StoryNarrativeAnalysis;
}
