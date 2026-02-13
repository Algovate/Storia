import type { VideoModelCapabilities } from "@/lib/modelCapabilities/types";

export type PromptStrategy = "AUTO_TEMPLATE" | "OMNI_REF";
export type ReferenceInputMode = "SINGLE_IMAGE" | "MULTI_IMAGE";
export type SingleImageSource = "RAW_FRAME" | "SMART_GRID";
export type FrameConstraintsPreference = "NONE" | "START_ONLY" | "START_END";
export type MediaReferencePolicy = "IMAGE_ONLY" | "MULTI_MODAL";
export type LegacyReferenceStrategy = "SINGLE_FRAME" | "SMART_GRID" | "OMNI_REF" | "MULTI_REFERENCE";

export interface VideoPromptStrategyConfig {
    promptStrategy: PromptStrategy;
    referenceInputMode: ReferenceInputMode;
    singleImageSource: SingleImageSource;
    frameConstraintsPreference: FrameConstraintsPreference;
    mediaReferencePolicy: MediaReferencePolicy;
}

export interface ResolvedVideoPromptStrategy extends VideoPromptStrategyConfig {
    fallbackReasons: string[];
    canUseMultipleReferences: boolean;
    canUseEndFrame: boolean;
    canTransportVideoReferences: boolean;
    canTransportAudioReferences: boolean;
}

export interface ReferenceTransportOverrides {
    canTransportVideoReferences?: boolean;
    canTransportAudioReferences?: boolean;
}

export const DEFAULT_VIDEO_PROMPT_STRATEGY: VideoPromptStrategyConfig = {
    promptStrategy: "AUTO_TEMPLATE",
    referenceInputMode: "SINGLE_IMAGE",
    singleImageSource: "RAW_FRAME",
    frameConstraintsPreference: "START_ONLY",
    mediaReferencePolicy: "MULTI_MODAL",
};

function mapLegacyReferenceStrategy(
    referenceStrategy?: string | null
): Partial<VideoPromptStrategyConfig> {
    switch (referenceStrategy as LegacyReferenceStrategy | undefined) {
        case "SMART_GRID":
            return {
                referenceInputMode: "SINGLE_IMAGE",
                singleImageSource: "SMART_GRID",
            };
        case "OMNI_REF":
            return {
                promptStrategy: "OMNI_REF",
                referenceInputMode: "SINGLE_IMAGE",
                singleImageSource: "RAW_FRAME",
            };
        case "MULTI_REFERENCE":
            return {
                promptStrategy: "OMNI_REF",
                referenceInputMode: "MULTI_IMAGE",
                singleImageSource: "RAW_FRAME",
            };
        case "SINGLE_FRAME":
        default:
            return {
                referenceInputMode: "SINGLE_IMAGE",
                singleImageSource: "RAW_FRAME",
            };
    }
}

export function normalizeVideoPromptStrategy(input: {
    config?: Record<string, unknown> | null;
    legacyReferenceStrategy?: string | null;
}): VideoPromptStrategyConfig {
    const legacyMapped = mapLegacyReferenceStrategy(input.legacyReferenceStrategy);
    const config = input.config || {};

    return {
        promptStrategy: (config.promptStrategy as PromptStrategy | undefined)
            || legacyMapped.promptStrategy
            || DEFAULT_VIDEO_PROMPT_STRATEGY.promptStrategy,
        referenceInputMode: (config.referenceInputMode as ReferenceInputMode | undefined)
            || legacyMapped.referenceInputMode
            || DEFAULT_VIDEO_PROMPT_STRATEGY.referenceInputMode,
        singleImageSource: (config.singleImageSource as SingleImageSource | undefined)
            || legacyMapped.singleImageSource
            || DEFAULT_VIDEO_PROMPT_STRATEGY.singleImageSource,
        frameConstraintsPreference: (config.frameConstraintsPreference as FrameConstraintsPreference | undefined)
            || DEFAULT_VIDEO_PROMPT_STRATEGY.frameConstraintsPreference,
        mediaReferencePolicy: (config.mediaReferencePolicy as MediaReferencePolicy | undefined)
            || DEFAULT_VIDEO_PROMPT_STRATEGY.mediaReferencePolicy,
    };
}

export function resolveVideoPromptStrategy(
    strategy: VideoPromptStrategyConfig,
    modelCaps: VideoModelCapabilities,
    overrides?: ReferenceTransportOverrides
): ResolvedVideoPromptStrategy {
    const fallbackReasons: string[] = [];
    const canUseMultipleReferences = modelCaps.supportsMultipleReferenceImages === true;
    const canUseEndFrame = modelCaps.supportsEndFrame === true;
    // Provider-level native transport for video/audio references is not fully implemented yet.
    // Keep these flags conservative to avoid silently dropping references.
    const canTransportVideoReferences = overrides?.canTransportVideoReferences ?? false;
    const canTransportAudioReferences = overrides?.canTransportAudioReferences ?? false;

    let referenceInputMode = strategy.referenceInputMode;
    if (referenceInputMode === "MULTI_IMAGE" && !canUseMultipleReferences) {
        referenceInputMode = "SINGLE_IMAGE";
        fallbackReasons.push("model_does_not_support_multi_reference_images");
    }

    let frameConstraintsPreference = strategy.frameConstraintsPreference;
    if (frameConstraintsPreference === "START_END" && !canUseEndFrame) {
        frameConstraintsPreference = "START_ONLY";
        fallbackReasons.push("model_does_not_support_end_frame");
    }

    return {
        ...strategy,
        referenceInputMode,
        frameConstraintsPreference,
        fallbackReasons,
        canUseMultipleReferences,
        canUseEndFrame,
        canTransportVideoReferences,
        canTransportAudioReferences,
    };
}
