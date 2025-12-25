import { ProjectStatus, PanelStatus } from "@prisma/client";
import { CAMERA_TYPES, EMOTIONS } from "@/lib/constants";

type CameraType = (typeof CAMERA_TYPES)[number]["value"];
type Emotion = (typeof EMOTIONS)[number]["value"];

export interface Project {
    id: string;
    name: string;
    description: string | null;
    status: ProjectStatus;
    thumbnailUrl?: string | null;
    thumbnailData?: Uint8Array | null;
    comicMode?: string; // "normal" | "action"
    consistencyProfile?: string | null; // JSON string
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
    mood: string | null;
    setting: string | null;
    panels?: Panel[];
}

export interface Character {
    id: string;
    projectId: string;
    name: string;
    description: string | null;
    appearance: string;
    clothing: string;
    colors: string;
    personality: string | null;
    isMain: boolean;
    referenceImage?: ReferenceImage | null;
}

export interface ReferenceImage {
    id: string;
    characterId: string;
    imageUrl: string;
    thumbnailUrl: string | null;
    isConfirmed: boolean;
}

export interface Panel {
    id: string;
    projectId: string;
    sceneId: string | null;
    order: number;
    cameraType: string | null;
    action: string;
    emotion: string | null;
    dialogue: string | null;
    imageUrl: string | null;
    status: PanelStatus;
    previousPanelId: string | null;
    // Action Comic Mode fields (optional)
    actionSemantic?: string | null; // JSON string
    fxConfig?: string | null; // JSON string
    sfxConfig?: string | null; // JSON string
    cleanImageUrl?: string | null;
    comicImageUrl?: string | null;
}
