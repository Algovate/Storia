import { describe, expect, it, vi } from "vitest";
import type { VideoModelCapabilities } from "@/lib/modelCapabilities/types";
import {
    buildRecommendedDurationOptions,
    getCustomDurationError,
    getModelDurationHint,
    getTargetDurationConfig,
    shouldAutoSelectDefaultDuration,
} from "./panelTargetDurationUtils";

function makeCapabilities(overrides: Partial<VideoModelCapabilities> = {}): VideoModelCapabilities {
    return {
        type: "video",
        modelFamily: "seedance",
        supportsStartFrame: true,
        supportsEndFrame: false,
        minDuration: 4,
        maxDuration: 12,
        defaultDuration: 10,
        asyncGeneration: true,
        resolutions: ["720p"],
        supportsAudio: false,
        ...overrides,
    };
}

describe("PanelTargetDurationSelector helpers", () => {
    it("supports custom fractional durations for continuous models", () => {
        const config = getTargetDurationConfig(makeCapabilities());

        expect(buildRecommendedDurationOptions(config)).toEqual([4, 5, 6, 7, 8, 9, 10, 11, 12]);
        expect(getCustomDurationError("7.5", config)).toBeNull();
        expect(getModelDurationHint(config)).toBe("可输入 4 - 12 秒");
    });

    it("keeps discrete model custom values valid instead of forcing preset-only matching", () => {
        const config = getTargetDurationConfig(makeCapabilities({
            supportedDurations: [4, 8, 12],
        }));

        expect(buildRecommendedDurationOptions(config)).toEqual([4, 8, 12]);
        expect(getCustomDurationError("7.5", config)).toBeNull();
        expect(getModelDurationHint(config)).toContain("模型原生支持 4/8/12 秒");
    });

    it("only auto-selects a default duration when the current target duration is null", () => {
        const onChange = vi.fn();

        expect(shouldAutoSelectDefaultDuration("seedance-1-5-pro", null, onChange)).toBe(true);
        expect(shouldAutoSelectDefaultDuration("seedance-1-5-pro", 7.5, onChange)).toBe(false);
        expect(shouldAutoSelectDefaultDuration("seedance-1-5-pro", 8, undefined)).toBe(false);
    });

    it("rejects custom durations outside the allowed range", () => {
        const config = getTargetDurationConfig(makeCapabilities({
            minDuration: 4,
            maxDuration: 12,
        }));

        expect(getCustomDurationError("13", config)).toBe("请输入 4 - 12 秒");
        expect(getCustomDurationError("3.5", config)).toBe("请输入 4 - 12 秒");
    });
});
