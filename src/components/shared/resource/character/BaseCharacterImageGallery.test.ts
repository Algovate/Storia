import { describe, expect, it } from "vitest";
import type { Character, CharacterForm } from "@/types/episode";
import { getCharacterReferenceImages } from "./BaseCharacterImageGallery";

function makeForm(overrides: Partial<CharacterForm> = {}): CharacterForm {
    return {
        id: "form-1",
        characterId: "char-1",
        name: "默认形态",
        description: "初始形态",
        appearance: "appearance",
        clothing: "clothing",
        colors: "colors",
        personality: null,
        order: 0,
        threeViewImageUrl: null,
        referenceVideoUrl: null,
        createdAt: new Date("2026-03-29T00:00:00.000Z"),
        updatedAt: new Date("2026-03-29T00:00:00.000Z"),
        ...overrides,
    };
}

function makeCharacter(overrides: Partial<Character> = {}): Character {
    return {
        id: "char-1",
        episodeId: "ep-1",
        name: "角色A",
        appearance: "appearance",
        clothing: "clothing",
        colors: "colors",
        isMain: false,
        description: null,
        personality: null,
        voiceConfig: null,
        defaultFormId: null,
        defaultForm: null,
        forms: [],
        ...overrides,
    };
}

describe("getCharacterReferenceImages", () => {
    it("returns the selected form image when the selected form has a three-view image", () => {
        const form = makeForm({ id: "form-1", threeViewImageUrl: "/images/form-1.png" });
        const character = makeCharacter({
            forms: [form],
            defaultForm: form,
            defaultFormId: form.id,
        });

        const images = getCharacterReferenceImages(character, [form], form.id);

        expect(images).toHaveLength(1);
        expect(images[0]).toMatchObject({
            id: "three_view",
            imageUrl: "/images/form-1.png",
            imageType: "three_view",
        });
    });

    it("falls back to defaultForm image when forms are missing", () => {
        const defaultForm = makeForm({ id: "default-form", threeViewImageUrl: "/images/default.png" });
        const character = makeCharacter({
            defaultForm,
            defaultFormId: defaultForm.id,
            forms: undefined,
        });

        const images = getCharacterReferenceImages(character, undefined, null);

        expect(images).toHaveLength(1);
        expect(images[0]).toMatchObject({
            id: "default_three_view",
            imageUrl: "/images/default.png",
            imageType: "three_view",
        });
    });

    it("returns empty state data when both forms and defaultForm are missing images", () => {
        const form = makeForm({ id: "form-1", threeViewImageUrl: null });
        const character = makeCharacter({
            forms: [form],
            defaultForm: form,
            defaultFormId: form.id,
        });

        const images = getCharacterReferenceImages(character, [form], form.id);

        expect(images).toEqual([]);
    });
});
