
/**
 * Character information from series context (for multi-episode continuity)
 */
export interface SeriesContextCharacter {
    name: string;
    description: string | null;
    appearance: string;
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
    mood: string;
    /** Physical location (e.g., "abandoned warehouse") */
    setting: string;
    /** References to original story text supporting this scene */
    evidenceRefs?: { id: string; content: string }[];
    /** Narrative purpose of this scene */
    sceneReason?: string;
    /** Reference to series location if applicable */
    seriesLocationRef?: string;
    /** Panels within this scene (if generated) */
    panels?: AnalyzedPanel[];
}

/**
 * Panel (shot) structure parsed from scene by AI
 */
export interface AnalyzedPanel {
    /** Visual action description (excludes dialogue) */
    action: string;
    /** Emotional tone of the panel */
    emotion?: string;
    /** Camera shot type (e.g., "close-up", "wide shot") */
    cameraType?: string;
    /** Camera angle (e.g., "low angle", "eye level") */
    cameraAngle?: string;
    /** References to original story text supporting this panel */
    evidenceRefs?: { id: string; content: string }[];
    /** Narrative purpose of this shot */
    shotReason?: string;
    /** Spoken dialogue in this panel */
    dialogue?: string;
    /** Narrative text/caption */
    narration?: string;
    /** Character names visible in this panel */
    charactersOnScreen?: string[];
    /** Item names visible in this panel */
    itemsOnScreen?: string[];
    /** Image generation prompt constraints */
    promptConstraints?: {
        /** Positive prompt additions */
        positive?: string;
        /** Negative prompt additions */
        negative?: string;
    };
    /** Estimated duration in seconds (AI suggested) */
    estimatedDuration?: number;
    /** Internal shot timeline for long-take panels (phases) */
    shotTimeline?: {
        duration: number;
        action: string;
        cameraMovement: string;
    }[];
    /** Start frame (首帧) description and params; output by AI at panel split, used for start-frame image generation */
    startFrame?: {
        description: string;
        timeOfDay?: string;
        focalLength?: string;
        depthOfField?: string;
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
    profession?: string;
    /** Character's role in the story */
    storyRole?: string;
    /** Personality traits */
    personality?: string;
    /** Reference to series character if applicable */
    seriesCharacterRef?: string;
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
    mood?: string;
    /** Reference to series location if applicable */
    seriesLocationRef?: string;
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
    storyRole?: string;
    /** Reference to series item if applicable */
    seriesItemRef?: string;
}
