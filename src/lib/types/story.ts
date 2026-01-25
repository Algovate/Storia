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
    gender?: string;
    ageRange?: string;
    profession?: string;
    storyRole?: string;
    personality?: string;
    seriesCharacterRef?: string; // Reference to SeriesCharacter name for binding
}

export interface ParsedItem {
    name: string;
    description: string;
    type: string;
    appearance: string;
    storyRole?: string;
    seriesItemRef?: string;
}

export interface ParsedPanel {
    action: string;
    evidenceRefs?: EvidenceRef[];
    shotReason?: string;
    emotion?: string;
    cameraType?: string;
    cameraAngle?: string;
    rhythmTag?: string;
    dialogue?: string;
    narration?: string;
    charactersOnScreen?: string[];
    itemsOnScreen?: string[];
    characterConstraints?: Record<string, unknown>;
    promptConstraints?: Record<string, unknown>;
    estimatedDuration?: number;
    shotTimeline?: Array<{
        duration: number;
        action: string;
        cameraMovement: string;
    }>;
    /** Start frame (首帧) description and params; output by AI at panel split */
    startFrame?: {
        description: string;
        timeOfDay?: string;
        focalLength?: string;
        depthOfField?: string;
    };
}

export interface ParsedScene {
    name?: string;
    description: string;
    mood?: string;
    setting?: string;
    seriesLocationName?: string; // Optional: map to a SeriesLocation by name
    seriesLocationRef?: string; // AI-assigned reference to SeriesLocation for binding
    evidenceRefs?: EvidenceRef[];
    evidenceNote?: string;
    sceneReason?: string;
    panels: ParsedPanel[];
}

export interface ParsedStoryData {
    characters: ParsedCharacter[];
    items?: ParsedItem[];
    scenes: ParsedScene[];
}
