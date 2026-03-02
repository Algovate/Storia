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
