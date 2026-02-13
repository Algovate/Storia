import { describe, expect, it } from "vitest";

import { isSoraFamilyModel } from "@/lib/video/modelCapabilities";

describe("isSoraFamilyModel", () => {
    it("returns true for canonical sora family models", () => {
        expect(isSoraFamilyModel("sora-2")).toBe(true);
        expect(isSoraFamilyModel("gptproto-sora-2-pro")).toBe(true);
    });

    it("returns true for aliased sora family models", () => {
        expect(isSoraFamilyModel("sora2")).toBe(true);
        expect(isSoraFamilyModel("gptproto-sora2-pro")).toBe(true);
    });

    it("returns false for non-sora families", () => {
        expect(isSoraFamilyModel("seedance-1-5-pro")).toBe(false);
        expect(isSoraFamilyModel("wan2.6-i2v")).toBe(false);
    });

    it("returns false for unknown or empty models", () => {
        expect(isSoraFamilyModel("unknown-model")).toBe(false);
        expect(isSoraFamilyModel("")).toBe(false);
        expect(isSoraFamilyModel(undefined)).toBe(false);
        expect(isSoraFamilyModel(null)).toBe(false);
    });
});
