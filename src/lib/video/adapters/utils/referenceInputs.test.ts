import { describe, expect, it } from "vitest";
import { collectReferenceImageUrls } from "./referenceInputs";

describe("collectReferenceImageUrls", () => {
    it("collects start image and referenceImages with dedupe", () => {
        const urls = collectReferenceImageUrls(
            {
                positivePrompt: "test",
                startImage: "https://example.com/start.jpg",
                referenceImages: [
                    "https://example.com/start.jpg",
                    "https://example.com/ref-1.jpg",
                    "https://example.com/ref-2.jpg",
                ],
            },
            { includeStartImage: true }
        );

        expect(urls).toEqual([
            "https://example.com/start.jpg",
            "https://example.com/ref-1.jpg",
            "https://example.com/ref-2.jpg",
        ]);
    });

    it("respects limit", () => {
        const urls = collectReferenceImageUrls(
            {
                positivePrompt: "test",
                startImage: "https://example.com/start.jpg",
                referenceImages: [
                    "https://example.com/ref-1.jpg",
                    "https://example.com/ref-2.jpg",
                ],
            },
            { includeStartImage: true, limit: 2 }
        );

        expect(urls).toHaveLength(2);
        expect(urls[0]).toBe("https://example.com/start.jpg");
        expect(urls[1]).toBe("https://example.com/ref-1.jpg");
    });
});

