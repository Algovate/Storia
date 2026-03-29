import { describe, expect, it } from "vitest";

import type { Scene } from "@/types/episode";
import { buildSceneResource } from "./sceneResource";

function makeScene(overrides: Partial<Scene> = {}): Scene {
    return {
        id: "scene-1",
        storyId: "story-1",
        name: null,
        order: 0,
        description: "宿迁古遇",
        mood: "欢快",
        episodeLocationId: null,
        episodeLocation: null,
        referenceImage: null,
        shots: [],
        panels: [],
        evidenceRefs: null,
        evidenceNote: null,
        sceneReason: null,
        ...overrides,
    };
}

describe("buildSceneResource", () => {
    it("maps scene reference image fields to ResourceCard-compatible top-level fields", () => {
        const scene = makeScene({
            name: "宿迁古遇",
            referenceImage: {
                id: "ref-1",
                sceneId: "scene-1",
                imageUrl: "/images/scene-1.png",
                thumbnailUrl: "/images/scene-1-thumb.png",
                isConfirmed: true,
                createdAt: new Date("2026-03-29T00:00:00.000Z"),
            },
        });

        const resource = buildSceneResource(scene, 0);

        expect(resource.name).toBe("宿迁古遇");
        expect(resource.imageUrl).toBe("/images/scene-1.png");
        expect(resource.thumbnailUrl).toBe("/images/scene-1-thumb.png");
        expect(resource.isConfirmed).toBe(true);
    });

    it("falls back to empty image fields when scene has no reference image", () => {
        const resource = buildSceneResource(makeScene(), 1);

        expect(resource.name).toBe("场景 2");
        expect(resource.imageUrl).toBeNull();
        expect(resource.thumbnailUrl).toBeNull();
        expect(resource.isConfirmed).toBe(false);
    });
});
