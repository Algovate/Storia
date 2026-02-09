import { describe, expect, it } from "vitest";
import { generateOmniRefPrompt } from "./omniRefPrompt";

describe("generateOmniRefPrompt", () => {
    it("does not emit fake fallback asset path when character has no form refs", () => {
        const scene = { id: "scene_1" } as any;
        const panels = [{ charactersOnScreen: "Alice", action: "Walks forward" }] as any;
        const characters = [{ name: "Alice" }] as any;

        const prompt = generateOmniRefPrompt(scene, panels, characters);

        expect(prompt).toContain("- **Alice**");
        expect(prompt).not.toContain("@assets/Alice.jpg");
    });
});
