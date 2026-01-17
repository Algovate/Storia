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
    evidenceRefs?: string | string[] | EvidenceRef[]; // Support legacy and new structured format
    shotReason?: string;
    emotion?: string;
    cameraType?: string;
    cameraAngle?: string;
    rhythmTag?: string;
    dialogue?: string;
    narration?: string;
    charactersOnScreen?: string[];
    characterConstraints?: Record<string, unknown>;
    promptConstraints?: Record<string, unknown>;
    estimatedDuration?: number;
    shotTimeline?: Array<{
        duration: number;
        action: string;
        cameraMovement: string;
    }>;
}

export interface ParsedScene {
    name?: string;
    description: string;
    mood?: string;
    setting?: string;
    seriesLocationName?: string; // Optional: map to a SeriesLocation by name
    seriesLocationRef?: string; // AI-assigned reference to SeriesLocation for binding
    evidenceRefs?: string | string[] | EvidenceRef[]; // Support legacy and new structured format
    evidenceNote?: string;
    sceneReason?: string;
    panels: ParsedPanel[];
}

export interface ParsedStoryData {
    characters: ParsedCharacter[];
    items?: ParsedItem[];
    scenes: ParsedScene[];
}
