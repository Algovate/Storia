import { describe, expect, it } from "vitest";

import { resolveStyleReferenceImageUrls } from "./utils";

describe("resolveStyleReferenceImageUrls", () => {
    it("prefers episode style references over series references", () => {
        const result = resolveStyleReferenceImageUrls(
            JSON.stringify([{ imageUrl: "/episode/style.png" }]),
            JSON.stringify([{ imageUrl: "/series/style.png" }]),
            "test"
        );

        expect(result).toEqual(["/episode/style.png"]);
    });

    it("falls back to series style references when episode references are missing", () => {
        const result = resolveStyleReferenceImageUrls(
            null,
            JSON.stringify([{ imageUrl: "/series/style.png" }]),
            "test"
        );

        expect(result).toEqual(["/series/style.png"]);
    });

    it("returns undefined when neither episode nor series references are available", () => {
        const result = resolveStyleReferenceImageUrls(null, null, "test");

        expect(result).toBeUndefined();
    });
});
