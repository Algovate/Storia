
export interface SeriesContextCharacter {
    name: string;
    description: string | null;
    appearance: string;
}

export interface SeriesContextLocation {
    name: string;
    description: string | null;
    setting: string | null;
}

export interface AnalyzedScene {
    name: string;
    description: string;
    mood: string;
    setting: string;
    evidenceRefs?: { id: string; content: string }[];
    sceneReason?: string;
    seriesLocationRef?: string;
    panels?: AnalyzedPanel[];
}

export interface AnalyzedPanel {
    action: string;
    emotion?: string;
    cameraType?: string;
    cameraAngle?: string;
    evidenceRefs?: { id: string; content: string }[];
    shotReason?: string;
    dialogue?: string;
    narration?: string;
    charactersOnScreen?: string[];
    promptConstraints?: {
        positive?: string;
        negative?: string;
    };
}

export interface SeriesContext {
    characters: SeriesContextCharacter[];
    locations: SeriesContextLocation[];
}

export interface AnalyzedCharacter {
    name: string;
    description: string;
    appearance: string;
    clothing: string;
    colors: string;
    gender: string;
    ageRange: string;
    profession?: string;
    storyRole?: string;
    personality?: string;
    seriesCharacterRef?: string;
}
