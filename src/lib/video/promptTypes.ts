export interface VideoPromptInput {
    action: string;
    cameraMotion?: string | null;
    cameraType?: string | null;
    emotion?: string | null;
    rhythmTag?: string | null;
    duration?: number;
    enrichmentContext?: Record<string, unknown> | null;
    characterContext?: string | null;
    settingContext?: string | null;
    previousShotContext?: string | null;
    negativePrompt?: string | null;
    styleConfig?: {
        colorContext?: string | null;
        lightingContext?: string | null;
        textureContext?: string | null;
        cameraContext?: string | null;
        globalTone?: string | null;
    };
    aspectRatio?: string | null;
    styleDetail?: string | null;
    timeOfDay?: string | null;
    focalLength?: string | null;
    depthOfField?: string | null;
    shotTimeline?: string | null;
}
