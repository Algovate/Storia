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

export interface ParsedPanel {
    action: string;
    evidenceRefs?: string | string[];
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
}

export interface ParsedScene {
    name?: string;
    description: string;
    mood?: string;
    setting?: string;
    seriesLocationName?: string; // Optional: map to a SeriesLocation by name
    seriesLocationRef?: string; // AI-assigned reference to SeriesLocation for binding
    evidenceRefs?: string | string[];
    evidenceNote?: string;
    sceneReason?: string;
    panels: ParsedPanel[];
}

export interface ParsedStoryData {
    characters: ParsedCharacter[];
    scenes: ParsedScene[];
}
