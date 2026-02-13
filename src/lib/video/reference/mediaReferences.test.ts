import { describe, expect, it } from "vitest";
import { buildImageReferencesFromUrls, collectPanelMediaReferences } from "./mediaReferences";

describe("buildImageReferencesFromUrls", () => {
    it("deduplicates and keeps stable order", () => {
        const refs = buildImageReferencesFromUrls([
            "https://a.test/1.jpg",
            "https://a.test/2.jpg",
            "https://a.test/1.jpg",
        ]);

        expect(refs).toHaveLength(2);
        expect(refs[0]?.url).toBe("https://a.test/1.jpg");
        expect(refs[0]?.role).toBe("start");
        expect(refs[1]?.url).toBe("https://a.test/2.jpg");
    });
});

describe("collectPanelMediaReferences", () => {
    it("collects character and previous panel media references", () => {
        const refs = collectPanelMediaReferences(
            {
                order: 3,
                characterReferenceUrl: "https://a.test/char-motion.mp4",
                audioUrl: "https://a.test/current-audio.wav",
            },
            [
                { order: 1, videoUrl: null, aiVideoUrl: null, audioUrl: null },
                { order: 2, videoUrl: "https://a.test/prev-video.mp4", aiVideoUrl: null, audioUrl: "https://a.test/prev-audio.wav" },
                { order: 3, videoUrl: null, aiVideoUrl: null, audioUrl: null },
            ]
        );

        expect(refs.videoClips.map((v) => v.url)).toContain("https://a.test/char-motion.mp4");
        expect(refs.videoClips.map((v) => v.url)).toContain("https://a.test/prev-video.mp4");
        expect(refs.audioClips.map((a) => a.url)).toContain("https://a.test/prev-audio.wav");
        expect(refs.audioClips.map((a) => a.url)).toContain("https://a.test/current-audio.wav");
    });
});

