import type { Scene } from "@/types/episode";
import { getSceneLocationName, getSceneLocationSetting } from "@/lib/scene/utils";
import type { SceneResource } from "./components/SceneCardHeader";

export type SceneCardResource = SceneResource & {
    imageUrl: string | null;
    thumbnailUrl: string | null;
    isConfirmed: boolean;
};

export function buildSceneResource(scene: Scene, index: number): SceneCardResource {
    return {
        ...scene,
        order: index,
        name: scene.name || `场景 ${index + 1}`,
        referenceImage: scene.referenceImage || null,
        setting: getSceneLocationSetting(scene) || getSceneLocationName(scene),
        imageUrl: scene.referenceImage?.imageUrl || null,
        thumbnailUrl: scene.referenceImage?.thumbnailUrl || null,
        isConfirmed: scene.referenceImage?.isConfirmed || false,
    };
}
