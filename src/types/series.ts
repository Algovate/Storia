import type { RepresentationType } from "@/lib/style/profiles";

export interface SeriesFormState {
    name: string;
    description: string;
    representationType: RepresentationType | null;
    sandiaoMode: boolean;
    stylePreset: string | null;
    styleDetail: string;
    globalNegativePrompt: string;
    colorPalette: string;
    lightingStyle: string;
    textureStyle: string;
    cinematicStyle: string | null;
    soraGenerationStyle: string | null;
    ttsModel: string;
    toneGuideline: string;
    imageGenModel: string;
    imageEditModel: string;
    videoModel: string;
    imageResolution: string;
    highFidelityMode: boolean;
    lockImageGenModel: boolean;
    lockImageEditModel: boolean;
    lockVideoModel: boolean;
    lockImageResolution: boolean;
    lockHighFidelityMode: boolean;
    targetDuration: number;
    lockTargetDuration: boolean;
    aspectRatio: string;
    lockAspectRatio: boolean;
    productionStrategy: string;
    lockProductionStrategy: boolean;
    singleClipMode: boolean;
    lockSingleClipMode: boolean;
    gridIncludeBlackFrame: boolean;
    lockGridIncludeBlackFrame: boolean;
}
