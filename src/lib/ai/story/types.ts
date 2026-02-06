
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
    /** Narrative text/caption */

    /** Character names visible in this panel */
    charactersOnScreen?: string[];
    /** Item names visible in this panel */
    itemsOnScreen?: string[];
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
