
import type { StyleContext } from "@/lib/style/composer";
import type { CharacterConstraints } from "@/lib/characters/forms";

export type { CharacterConstraints };

export type PromptConstraints = {
    positive?: string[] | null;
    negative?: string[] | null;
};

export interface CharacterReferenceInput {
    name: string;
    referenceImages: {
        data: string;
        type: string; // "portrait" | "sheet" | "other"
        label?: string;
    }[];
    isMain: boolean;
    // Character forms data (optional, for form selection)
    forms?: Array<{
        name: string;
        appearance: string;
        clothing: string;
        colors: string;
        personality?: string | null;
        isDefault?: boolean; // Added isDefault
        referenceImages: {
            data: string;
            type: string;
            label?: string;
        }[];
    }>;
    defaultForm?: {
        appearance: string;
        clothing: string;
        colors: string;
        personality?: string | null;
        referenceImages: {
            data: string;
            type: string;
            label?: string;
        }[];
    };
}

export interface HighFidelityOptions {
    enabled: boolean;
    resolution?: "1K" | "2K" | "4K";
}

export interface SceneContext {
    description?: string | null;
    mood?: string | null;
    location?: string | null;
}

export interface AssemblePayloadInput {
    action: string;
    emotion: string | null;
    cameraType: string | null;
    cameraAngle: string | null;
    dialogue: string | null;
    characterDescription: string;

    charactersOnScreen?: string[] | null;
    characterConstraints?: CharacterConstraints | null;
    promptConstraints?: PromptConstraints | null;
    actionSemantic?: {
        category: string;
        phase: string;
        intensity: string;
        camera: string;
        fx_profile: string;
    } | null;
    styleContext?: StyleContext;
    retryAttempt?: number;
    globalNegativePrompt?: string | null;
    referenceImageData?: string;
    sceneReferenceImageData?: string;
    previousPanelData?: string;
    sceneContext?: SceneContext | null;
    itemContexts?: Array<{
        name: string;
        description: string;
        referenceImage?: string;
    }> | null;
    panelCinematicPrompt?: string | null;
    allCharacterRefs?: CharacterReferenceInput[] | null;
    imageGenModel?: string; // For creating targetModel string if needed by caller, but mostly for future use
}

export interface AssembledPayload {
    prompt: string;
    referenceImages: Array<{ data: string; mimeType: string; label: string }>;
}

export interface ItemGenerationOptions {
    asReferenceSheet?: boolean;
}
