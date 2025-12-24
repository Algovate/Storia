export interface Project {
    id: string;
    name: string;
    description?: string | null;
    status: string;
    story?: Story | null;
    characters?: Character[];
    panels?: Panel[];
}

export interface Story {
    id: string;
    projectId: string;
    rawText: string;
    scenes?: Scene[];
}

export interface Scene {
    id: string;
    storyId: string;
    order: number;
    description: string;
    mood?: string | null;
    setting?: string | null;
    panels?: Panel[];
}

export interface Character {
    id: string;
    projectId: string;
    name: string;
    description?: string | null;
    appearance: string;
    clothing: string;
    colors: string;
    personality?: string | null;
    isMain: boolean;
    referenceImage?: ReferenceImage | null;
}

export interface ReferenceImage {
    id: string;
    characterId: string;
    imageUrl: string;
    thumbnailUrl?: string | null;
    isConfirmed: boolean;
}

export interface Panel {
    id: string;
    projectId: string;
    sceneId?: string | null;
    order: number;
    cameraType?: string | null;
    action: string;
    emotion?: string | null;
    dialogue?: string | null;
    imageUrl?: string | null;
    status: string;
    previousPanelId?: string | null;
}

