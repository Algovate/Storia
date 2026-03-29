import type { RepresentationType } from "@/lib/style/profiles";
import type { PanelingStrategy } from "@/lib/story/panelingStrategy";
import type { GenerationEngine } from "@/lib/video/utils/videoConfigUtils";

export interface SeriesFormState {
    name: string;
    description: string;
    representationType: RepresentationType | null;
    panelingStrategy: PanelingStrategy;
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
    referenceImageGenModel: string;  // Dedicated model for reference images (characters/locations/items)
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
    lockPanelingStrategy: boolean;
    aspectRatio: string;
    lockAspectRatio: boolean;
    productionStrategy: string;
    lockProductionStrategy: boolean;
    generationEngine: GenerationEngine;
    lockGenerationEngine: boolean;
    gridIncludeBlackFrame: boolean;
    lockGridIncludeBlackFrame: boolean;
}
