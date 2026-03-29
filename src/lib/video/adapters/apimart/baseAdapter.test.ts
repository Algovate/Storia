import { describe, expect, it } from "vitest";
import { applyInputSourcesToApimartPayload } from "./baseAdapter";
import type { VideoShotSpec } from "@/types/shotSpec";

function makeSpec(overrides?: Partial<VideoShotSpec["inputs"]>): VideoShotSpec {
    return {
        id: "s1",
        panelId: "p1",
        type: "video",
        status: "pending",
        inputs: {
            positivePrompt: "test",
            ...overrides,
        },
        parameters: {
            model: "apimart-seedance",
            duration: 5,
        },
    };
}

describe("applyInputSourcesToApimartPayload", () => {
    it("injects video and audio references into input_source", () => {
        const spec = makeSpec({
            referenceVideoClips: ["https://example.com/ref-video.mp4"],
            referenceAudioClips: ["https://example.com/ref-audio.wav"],
        });
        const payload = applyInputSourcesToApimartPayload({ model: "seedance-1-5-pro", prompt: "x" }, spec);
        expect(payload.input_source).toEqual([
            "https://example.com/ref-video.mp4",
            "https://example.com/ref-audio.wav",
        ]);
    });

    it("does not override existing input_source", () => {
        const spec = makeSpec({
            referenceVideoClips: ["https://example.com/ref-video.mp4"],
        });
        const payload = applyInputSourcesToApimartPayload(
            { model: "seedance-1-5-pro", prompt: "x", input_source: ["https://existing.test/source.mp4"] },
            spec
        );
        expect(payload.input_source).toEqual(["https://existing.test/source.mp4"]);
    });
});
