import { useMemo } from "react";
import type { Panel, Character } from "@/types/episode";
import { getSceneLocationDisplay } from "@/lib/scene/utils";
import { parseStringArray } from "../../utils";

export interface LocationInfo {
    name: string;
    imageUrl?: string;
    source: string;
}

export interface CharacterInfo {
    id?: string;
    name: string;
    imageUrl?: string;
    isMain?: boolean;
}

export interface ItemInfo {
    id: string;
    name: string;
    imageUrl?: string;
    type: "Episode Item" | "Series Item";
}

export function useLocationInfo(panel: Panel): LocationInfo {
    return useMemo(() => {
        const scene = panel.scene;
        let name = getSceneLocationDisplay(scene) || "未指定地点";
        let imageUrl: string | undefined;
        let source = "Scene Setting";

        if (scene?.referenceImage?.imageUrl) {
            imageUrl = scene.referenceImage.imageUrl;
            source = "场景氛围图";
        } else if (scene?.episodeLocation?.imageUrl) {
            name = scene.episodeLocation.name;
            imageUrl = scene.episodeLocation.imageUrl;
            source = "剧集地点";
        } else if (scene?.episodeLocation?.seriesLocation?.imageUrl) {
            name = scene.episodeLocation.seriesLocation.name;
            imageUrl = scene.episodeLocation.seriesLocation.imageUrl;
            source = "系列地点";
        }

        return { name, imageUrl: imageUrl || undefined, source };
    }, [panel.scene]);
}

export function useCharacterInfo(panel: Panel, characters: Character[]): CharacterInfo[] {
    return useMemo(() => {
        const charNames = parseStringArray(panel.charactersOnScreen);
        return charNames.map(name => {
            const match = characters.find(c => c.name === name);
            const form = match?.defaultForm;

            // Direct field access with priority: Face > ThreeView > Others
            const refImage = form?.faceSheetImageUrl
                || form?.threeViewImageUrl
                || form?.outfitDesignImageUrl
                || form?.actionPoseImageUrl
                || form?.itemDesignImageUrl
                || null;

            return {
                id: match?.id,
                name,
                imageUrl: refImage || undefined,
                isMain: match?.isMain
            };
        });
    }, [panel.charactersOnScreen, characters]);
}

export function useItemInfo(panel: Panel): ItemInfo[] {
    return useMemo(() => {
        const result: ItemInfo[] = [];
        if (panel.items && panel.items.length > 0) {
            result.push(...panel.items.map(item => ({
                id: item.id,
                name: item.name,
                imageUrl: item.imageUrl || undefined,
                type: "Episode Item" as const
            })));
        }
        return result;
    }, [panel.items]);
}
