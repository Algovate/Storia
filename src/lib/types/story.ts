// Evidence reference structure for traceability
export interface EvidenceRef {
    id: string;      // Evidence ID (e.g., "E1", "E2")
    content: string; // Actual text excerpt from the original story
}

export interface ParsedCharacter {
    name: string;
    description: string;
    appearance: string;
    clothing: string;
    colors: string[] | string;
    gender?: string | null;
    ageRange?: string | null;
    storyRole?: string | null;
    personality?: string | null;
    seriesCharacterRef?: string | null; // Reference to SeriesCharacter name for binding
    seriesCharacterForm?: string | null; // Legacy single-form reference for compatibility
    seriesCharacterForms?: string[] | null; // Multi-form reference when story includes phase changes
}

export interface ParsedItem {
    name: string;
    description: string;
    type: string;
    appearance: string;
    storyRole?: string | null;
    seriesItemRef?: string | null;
}

export interface ParsedPanel {
    action: string;
    evidenceRefs?: EvidenceRef[] | null;
    shotReason?: string | null;
    emotion?: string | null;
    cameraType?: string | null;
    cameraAngle?: string | null;
    rhythmTag?: string | null;
    dialogue?: string | null;
    dialogueSpeakerName?: string | null;

    charactersOnScreen?: string[] | null;
    itemsOnScreen?: string[] | null;
    characterConstraints?: Record<string, unknown> | null;
    promptConstraints?: Record<string, unknown> | null;
    estimatedDuration?: number | null;
    shotTimeline?: Array<{
        duration: number;
        action: string;
        cameraMovement: string;
    }> | null;
    /** Start frame (首帧) description and params; output by AI at panel split */
    startFrame?: {
        description: string;
        timeOfDay?: string | null;
        focalLength?: string | null;
        depthOfField?: string | null;
    } | null;
}

/**
 * Atomic narrative unit parsed from a scene by AI (Story Engine output).
 * Each Shot maps to exactly one Panel by default (Layout Engine 1:1 mode).
 */
export interface ParsedShot {
    /** Narrative action description (pure motion/action, no dialogue) */
    action: string;
    /** Spoken dialogue, if any */
    dialogue?: string | null;
    /** Explicit speaker name (must be in charactersOnScreen) */
    dialogueSpeakerName?: string | null;
    /** Emotional tone of this shot */
    emotion?: string | null;
    /** Characters present in this shot */
    charactersOnScreen?: string[] | null;
    /** Items present in this shot */
    itemsOnScreen?: string[] | null;
    /** Character constraints for image generation */
    characterConstraints?: Record<string, unknown> | null;
    /** Evidence refs to original story text */
    evidenceRefs?: EvidenceRef[] | null;
    /** Camera shot type, inferred by AI */
    cameraType?: string | null;
    /** Camera angle, inferred by AI */
    cameraAngle?: string | null;
    /** AI-suggested duration in seconds */
    estimatedDuration?: number | null;
    /** Start frame description for image generation */
    startFrame?: {
        description: string;
        timeOfDay?: string | null;
        focalLength?: string | null;
        depthOfField?: string | null;
    } | null;
    /** Prompt constraints for image generation */
    promptConstraints?: Record<string, unknown> | null;
}

export interface ParsedScene {
    name?: string | null;
    description: string;
    mood?: string | null;
    setting?: string | null;
    seriesLocationName?: string | null; // Optional: map to a SeriesLocation by name
    seriesLocationRef?: string | null; // AI-assigned reference to SeriesLocation for binding
    evidenceRefs?: EvidenceRef[] | null;
    evidenceNote?: string | null;
    sceneReason?: string | null;
    panels: ParsedPanel[];
    /**
     * Shots derived from panels at save time (Story Engine output).
     * When present, saved to the Shot entity; each Shot maps 1:1 to a Panel by default.
     * If absent, panels are used as-is without creating Shot records.
     */
    shots?: ParsedShot[];
    narrationSegments?: {
        text: string;
        startPanelIndex: number;
        endPanelIndex: number;
        speakerName?: string;
        emotion?: string;
    }[];
}

export interface ParsedStoryData {
    characters: ParsedCharacter[];
    items?: ParsedItem[];
    scenes: ParsedScene[];
}
