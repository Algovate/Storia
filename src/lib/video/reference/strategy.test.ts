import { describe, expect, it } from "vitest";
import { normalizeVideoPromptStrategy, resolveVideoPromptStrategy } from "./strategy";

describe("video reference strategy mapping", () => {
    it("maps legacy MULTI_REFERENCE to OMNI_REF + MULTI_IMAGE", () => {
        const strategy = normalizeVideoPromptStrategy({
            config: null,
            legacyReferenceStrategy: "MULTI_REFERENCE",
        });

        expect(strategy.promptStrategy).toBe("OMNI_REF");
        expect(strategy.referenceInputMode).toBe("MULTI_IMAGE");
    });

    it("uses explicit config over legacy fallback", () => {
        const strategy = normalizeVideoPromptStrategy({
            config: {
                promptStrategy: "AUTO_TEMPLATE",
                referenceInputMode: "SINGLE_IMAGE",
                singleImageSource: "SMART_GRID",
            },
            legacyReferenceStrategy: "MULTI_REFERENCE",
        });

        expect(strategy.promptStrategy).toBe("AUTO_TEMPLATE");
        expect(strategy.referenceInputMode).toBe("SINGLE_IMAGE");
        expect(strategy.singleImageSource).toBe("SMART_GRID");
    });
});

describe("video reference strategy fallback", () => {
    it("falls back MULTI_IMAGE when model doesn't support multi references", () => {
        const resolved = resolveVideoPromptStrategy(
            {
                promptStrategy: "OMNI_REF",
                referenceInputMode: "MULTI_IMAGE",
                singleImageSource: "RAW_FRAME",
                frameConstraintsPreference: "START_ONLY",
                mediaReferencePolicy: "MULTI_MODAL",
            },
            {
                type: "video",
                modelFamily: "other",
                supportsStartFrame: true,
                supportsEndFrame: false,
                supportsMultipleReferenceImages: false,
                minDuration: 2,
                maxDuration: 8,
                asyncGeneration: true,
                resolutions: ["720p"],
                supportsAudio: false,
            }
        );

        expect(resolved.referenceInputMode).toBe("SINGLE_IMAGE");
        expect(resolved.fallbackReasons).toContain("model_does_not_support_multi_reference_images");
    });

    it("falls back START_END to START_ONLY when model has no end frame support", () => {
        const resolved = resolveVideoPromptStrategy(
            {
                promptStrategy: "AUTO_TEMPLATE",
                referenceInputMode: "SINGLE_IMAGE",
                singleImageSource: "RAW_FRAME",
                frameConstraintsPreference: "START_END",
                mediaReferencePolicy: "IMAGE_ONLY",
            },
            {
                type: "video",
                modelFamily: "seedance",
                supportsStartFrame: true,
                supportsEndFrame: false,
                supportsMultipleReferenceImages: true,
                minDuration: 4,
                maxDuration: 12,
                asyncGeneration: true,
                resolutions: ["720p"],
                supportsAudio: true,
            }
        );

        expect(resolved.frameConstraintsPreference).toBe("START_ONLY");
        expect(resolved.fallbackReasons).toContain("model_does_not_support_end_frame");
    });

    it("keeps media transport disabled conservatively", () => {
        const resolved = resolveVideoPromptStrategy(
            {
                promptStrategy: "OMNI_REF",
                referenceInputMode: "MULTI_IMAGE",
                singleImageSource: "RAW_FRAME",
                frameConstraintsPreference: "START_ONLY",
                mediaReferencePolicy: "MULTI_MODAL",
            },
            {
                type: "video",
                modelFamily: "other",
                supportsStartFrame: false,
                supportsEndFrame: false,
                supportsCharacterVideoReference: true,
                supportsMultipleReferenceImages: true,
                minDuration: 5,
                maxDuration: 15,
                asyncGeneration: true,
                resolutions: ["720p"],
                supportsAudio: true,
            }
        );

        expect(resolved.canTransportVideoReferences).toBe(false);
        expect(resolved.canTransportAudioReferences).toBe(false);
    });

    it("allows transport override for provider-native support", () => {
        const resolved = resolveVideoPromptStrategy(
            {
                promptStrategy: "OMNI_REF",
                referenceInputMode: "MULTI_IMAGE",
                singleImageSource: "RAW_FRAME",
                frameConstraintsPreference: "START_ONLY",
                mediaReferencePolicy: "MULTI_MODAL",
            },
            {
                type: "video",
                modelFamily: "other",
                supportsStartFrame: true,
                supportsEndFrame: false,
                supportsMultipleReferenceImages: true,
                minDuration: 4,
                maxDuration: 12,
                asyncGeneration: true,
                resolutions: ["720p"],
                supportsAudio: false,
            },
            {
                canTransportVideoReferences: true,
            }
        );

        expect(resolved.canTransportVideoReferences).toBe(true);
        expect(resolved.canTransportAudioReferences).toBe(false);
    });
});
