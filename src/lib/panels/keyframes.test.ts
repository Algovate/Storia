import { describe, expect, it } from "vitest";
import { buildKeyframeSegments, normalizePanelKeyframes } from "./keyframes";

describe("keyframes", () => {
    it("preserves action when normalizing keyframes", () => {
        const frames = normalizePanelKeyframes([
            {
                id: "kf_1",
                timeRatio: 0.5,
                imageUrl: "/uploads/kf.png",
                action: "character turns to camera",
            },
        ]);

        expect(frames).toHaveLength(1);
        expect(frames[0].action).toBe("character turns to camera");
    });

    it("builds segments without forcing minimum duration inflation", () => {
        const segments = buildKeyframeSegments(
            "/uploads/start.png",
            [
                { id: "kf_1", timeRatio: 0.01, imageUrl: "/uploads/k1.png" },
                { id: "kf_2", timeRatio: 0.02, imageUrl: "/uploads/k2.png" },
            ],
            1
        );

        const total = segments.reduce((sum, seg) => sum + seg.durationSec, 0);
        expect(total).toBeLessThanOrEqual(1.01);
    });
});
