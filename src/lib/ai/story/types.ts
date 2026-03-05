
import type { EpisodeSanitizationConfig, SeriesSanitizationConfig } from "@/types/episode";

/**
 * Common options for AI analysis functions
 */
export interface BaseAnalyzeOptions {
    seriesContext?: SeriesContext;
    characterHints?: string[];
    sanitizationConfig?: {
        episode?: EpisodeSanitizationConfig | null;
        series?: SeriesSanitizationConfig | null;
    };
}

/**
 * Character information from series context (for multi-episode continuity)
 */
export interface SeriesContextCharacter {
    name: string;
    description: string | null;
    appearance: string;
    forms?: Array<{
        name: string;
        description: string | null;
        appearance: string;
        clothing: string;
        colors: string;
        isDefault: boolean;
    }>;
}

/**
 * Location information from series context (for multi-episode continuity)
 */
export interface SeriesContextLocation {
    name: string;
    description: string | null;
    setting: string | null;
}

/**
 * Item information from series context (for multi-episode continuity)
 */
export interface SeriesContextItem {
    name: string;
    description: string | null;
    type: string | null;
}

/**
 * Scene structure parsed from story by AI
 */
export interface AnalyzedScene {
    /** Short descriptive name for the scene */
    name: string;
    /** Visual description including time, place, and key events */
    description: string;
    /** Emotional atmosphere (e.g., "tense", "joyful") */
    mood?: string | null;
    /** Physical location (e.g., "abandoned warehouse") */
    setting?: string | null;
    /** References to original story text supporting this scene */
    evidenceRefs?: { id: string; content: string }[];
    /** Narrative purpose of this scene */
    sceneReason?: string | null;
    /** Reference to series location if applicable */
    seriesLocationRef?: string | null;
    /** Panels within this scene (if generated) */
    panels?: AnalyzedPanel[];
    /** 
     * Narration/Dialogue segments that span multiple panels (or single). 
     * Preferred over panel.narration for pacing control.
     */
    narrationSegments?: {
        text: string;
        /** 0-based index of the first panel this segment covers */
        startPanelIndex: number;
        /** 0-based index of the last panel this segment covers (inclusive) */
        endPanelIndex: number;
        /** Speaker name (default "Narrator") */
        speakerName?: string;
        /** Emotion/Mood for voice generation */
        emotion?: string;
    }[];
}

/**
 * Panel (shot) structure parsed from scene by AI
 */
export interface AnalyzedPanel {
    /** Unique identifier for the panel */
    id?: string;
    /** Visual action description (excludes dialogue) */
    action: string;
    /** Emotional tone of the panel */
    emotion?: string | null;
    /** Camera shot type (e.g., "close-up", "wide shot") */
    cameraType?: string | null;
    /** Camera angle (e.g., "low angle", "eye level") */
    cameraAngle?: string | null;
    /** References to original story text supporting this panel */
    evidenceRefs?: { id: string; content: string }[];
    /** Narrative purpose of this shot */
    shotReason?: string | null;
    /** Spoken dialogue in this panel */
    dialogue?: string | null;
    /** Explicit speaker name for dialogue */
    dialogueSpeakerName?: string | null;

    /** Character names visible in this panel */
    charactersOnScreen?: string[];
    /** Item names visible in this panel */
    itemsOnScreen?: string[];
    /** Character constraints for image generation (including form mapping) */
    characterConstraints?: {
        includeOnly?: string[] | null;
        exclude?: string[] | null;
        characterReferenceId?: string | null;
        characterForms?: Record<string, string> | null;
    } | null;
    /** Image generation prompt constraints */
    promptConstraints?: {
        /** Positive prompt additions */
        positive?: string | null;
        /** Negative prompt additions */
        negative?: string | null;
    };
    /** Estimated duration in seconds (AI suggested) */
    estimatedDuration?: number | null;
    /** Internal shot timeline for long-take panels (phases) */
    shotTimeline?: {
        duration: number;
        action: string;
        cameraMovement: string;
    }[];
    /** Start frame (首帧) description and params; output by AI at panel split, used for start-frame image generation */
    startFrame?: {
        description: string;
        timeOfDay?: string | null;
        focalLength?: string | null;
        depthOfField?: string | null;
    };
}

/**
 * Series-level context for multi-episode continuity
 */
export interface SeriesContext {
    characters: SeriesContextCharacter[];
    locations: SeriesContextLocation[];
    items: SeriesContextItem[];
}

/**
 * Character information extracted from story by AI
 */
export interface AnalyzedCharacter {
    /** Character name */
    name: string;
    /** General character description */
    description: string;
    /** Physical appearance details */
    appearance: string;
    /** Clothing description */
    clothing: string;
    /** Color palette for this character */
    colors: string;
    /** Character gender */
    gender: string;
    /** Age range (e.g., "20-30", "elderly") */
    ageRange: string;
    /** Character's profession/occupation */
    profession?: string | null;
    /** Character's role in the story */
    storyRole?: string | null;
    /** Personality traits */
    personality?: string | null;
    /** Reference to series character if applicable */
    seriesCharacterRef?: string | null;
    /** Reference to specific form of series character if applicable */
    seriesCharacterForm?: string | null;
    /** References to multiple forms of a series character when story spans different phases */
    seriesCharacterForms?: string[] | null;
}

/**
 * Location information extracted from story by AI
 */
export interface AnalyzedLocation {
    /** Location name */
    name: string;
    /** Location description */
    description: string;
    /** Physical setting details */
    setting: string;
    /** Atmosphere/mood of the location */
    mood?: string | null;
    /** Reference to series location if applicable */
    seriesLocationRef?: string | null;
}

/**
 * Item (Prop/Object) information extracted from story by AI
 */
export interface AnalyzedItem {
    /** Item name */
    name: string;
    /** Item description */
    description: string;
    /** Item type (e.g., "weapon", "vehicle", "clothing", "prop") */
    type: string;
    /** Visual appearance details */
    appearance: string;
    /** Item's role or purpose in the story */
    storyRole?: string | null;
    /** Reference to series item if applicable */
    seriesItemRef?: string | null;
}

/**
 * Novel Chapter structure
 */
export interface ParsedChapter {
    id: string;
    title: string;
    content: string; // The subset of text for this chapter
    wordCount: number;
    startLine: number; // Line number in original file (1-based)
    endLine: number;
}

/**
 * Story Arc structure (for high-level planning)
 */
export interface StoryArc {
    id: string;
    name: string; // e.g., "The Beginning", "The Tournament"
    description: string;
    chapterIds: string[]; // IDs of chapters included in this arc
    suggestedEpisodes: number; // AI estimated number of episodes
    status: 'planned' | 'processing' | 'completed';
}

/**
 * Story Engine Redesign Types
 */

export interface StoryKnowledgeBase {
    seriesSummary: string | { logline: string; synopsis: string };
    characters: AnalyzedCharacter[];
    worldRules: WorldRule[];
    themes?: {
        central: string;
        motifs: string[]; // List of recurring motifs
    };
    narrative?: {
        rules: string; // POV, structure, etc.
        tone: string; // Tone spectrum description
    };
    chapterSummaries: Record<string, ChapterAnalysis>;
    updatedAt: string;
}

export interface WorldRule {
    name: string;
    description: string;
    category: 'magic' | 'technology' | 'society' | 'geography' | 'history' | 'other';
}

export interface ChapterAnalysis {
    id: string; // Chapter ID
    title: string;
    summary: string; // Detailed summary (300-500 words)
    charactersPresent: string[]; // Names of characters in this chapter
    keyEvents: string[]; // List of major plot points
    locations: string[]; // Locations visited
    timeframe?: string; // e.g., "Day 1", "Year 2024"
    pacing?: 'slow' | 'moderate' | 'fast';
    mood?: string;
}
