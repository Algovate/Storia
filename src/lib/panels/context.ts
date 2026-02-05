
import { PanelWithScene } from "@/lib/panels/generation";
import { loadImageAsBase64 } from "@/lib/panels/serverUtils";
import { getSceneMood, getSceneLocationSetting } from "@/lib/scene/utils";
import type { SceneContext } from "@/lib/ai/generation/types";
import type { CharacterReferenceInput } from "@/lib/ai/imageGenerator";
import type { CharacterWithRef } from "@/lib/panels/generation";

/**
 * Resolve scene context and reference image data for a panel.
 * Handles priority: SceneReferenceImage (if confirmed) > EpisodeLocation.imageUrl
 */
export async function resolveSceneResources(panel: PanelWithScene): Promise<{
    sceneContext: SceneContext | null;
    sceneReferenceImageData: string | undefined;
}> {
    let sceneReferenceImageData: string | undefined;
    const sceneName = panel.scene?.name || (panel.scene ? `Scene #${panel.scene.order + 1}` : 'unknown');

    // 1. Try scene reference image first (if confirmed)
    if (panel.scene?.referenceImage?.imageUrl && panel.scene.referenceImage.isConfirmed) {
        const imageData = await loadImageAsBase64(panel.scene.referenceImage.imageUrl);
        if (imageData) {
            sceneReferenceImageData = imageData;
            console.log(`[context/scene] Using specific scene reference image for panel ${panel.id} (scene: "${sceneName}")`);
        } else {
            console.warn(`[context/scene] Scene reference image file not found for panel ${panel.id}`);
        }
    }

    // 2. Fallback to episode location image
    if (!sceneReferenceImageData && panel.scene?.episodeLocation?.imageUrl) {
        // In preview/dry-run, we might want to check if the scene ref exists but represents a "rejected" state?
        // But the logic is: if scene ref confirmed, use it. Else fall back.
        // If scene ref exists but UNCONFIRMED, we skip it and fall back to location.
        const imageData = await loadImageAsBase64(panel.scene.episodeLocation.imageUrl);
        if (imageData) {
            sceneReferenceImageData = imageData;
            const locationName = panel.scene.episodeLocation.name || panel.scene.episodeLocation.setting || 'location';
            console.log(`[context/scene] Using linked location image for panel ${panel.id} (Location: "${locationName}")`);
        } else {
            console.warn(`[context/scene] Location reference image file not found for panel ${panel.id}`);
        }
    }

    // Build Scene Context
    const sceneContext: SceneContext | null = panel.scene ? {
        description: panel.scene.description,
        mood: getSceneMood(panel.scene),
        location: getSceneLocationSetting(panel.scene)
    } : null;

    return { sceneContext, sceneReferenceImageData };
}

/**
 * Resolve item contexts for a panel.
 * Aggregates SeriesItem, Panel Items, and Scene Items.
 */
export async function resolveItemResources(panel: PanelWithScene): Promise<Array<{
    name: string;
    description: string;
    referenceImage?: string
}>> {
    const itemContexts: Array<{ name: string; description: string; referenceImage?: string }> = [];

    // 1. Process Series Item
    if (panel.seriesItem) {
        let itemRefImage: string | undefined;
        if (panel.seriesItem.imageUrl) {
            itemRefImage = await loadImageAsBase64(panel.seriesItem.imageUrl);
        }
        itemContexts.push({
            name: panel.seriesItem.name,
            description: panel.seriesItem.description || "",
            referenceImage: itemRefImage
        });
    }

    // 2. Process Episode Items (Directly on Panel)
    if (panel.items && panel.items.length > 0) {
        for (const item of panel.items) {
            // Avoid duplicates if same as series item
            if (panel.seriesItem && item.id === panel.seriesItem.id) continue;

            let itemRefImage: string | undefined;
            if (item.imageUrl) {
                itemRefImage = await loadImageAsBase64(item.imageUrl);
            }
            itemContexts.push({
                name: item.name,
                description: item.description || "",
                referenceImage: itemRefImage
            });
        }
    }

    // 3. Process Scene Items
    if (panel.scene?.items && panel.scene.items.length > 0) {
        for (const item of panel.scene.items) {
            // Avoid duplicates if already in itemContexts via panel.items or seriesItem
            // We use ID check assuming item objects have IDs. 
            // Note: panel.items elements are EpisodeItem. item here is also EpisodeItem.
            const alreadyIncluded = panel.items?.some(pi => pi.id === item.id) || (panel.seriesItem?.id === item.id);
            if (alreadyIncluded) continue;

            let itemRefImage: string | undefined;
            if (item.imageUrl) {
                itemRefImage = await loadImageAsBase64(item.imageUrl);
            }
            itemContexts.push({
                name: item.name,
                description: item.description || "",
                referenceImage: itemRefImage
            });
        }
    }

    return itemContexts;
}

/**
 * Resolve character references for standard generation (multi-character).
 * This logic creates the CharacterReferenceInput array used by the key consistency engine.
 * @param characters List of characters to resolve
 * @param options.useUrls If true, returns image URLs instead of loading Base64 data (useful for previews/dry-runs)
 */
export async function resolveCharacterReferences(
    characters: CharacterWithRef[],
    options: { useUrls?: boolean } = {}
): Promise<CharacterReferenceInput[]> {
    const { buildAllFormsData } = await import("@/lib/characters/forms");

    const allCharacterRefs: CharacterReferenceInput[] = [];

    for (const char of characters) {
        const form = char.defaultForm;
        const imagesData: { data: string; type: string; label?: string }[] = [];

        // Load images from direct fields (new schema)
        const imageFieldMap: { field: string | null | undefined; type: string; label: string }[] = [
            { field: form?.threeViewImageUrl, type: "three_view", label: "three-view" },
            { field: form?.faceSheetImageUrl, type: "sheet", label: "face sheet" },
            { field: form?.itemDesignImageUrl, type: "item_design", label: "items" },
            { field: form?.actionPoseImageUrl, type: "action_pose", label: "action" },
            { field: form?.outfitDesignImageUrl, type: "outfit_design", label: "outfit" },
        ];

        for (const { field: imageUrl, type, label } of imageFieldMap) {
            if (imageUrl) {
                if (options.useUrls) {
                    imagesData.push({ data: imageUrl, type, label });
                } else {
                    const data = await loadImageAsBase64(imageUrl);
                    if (data) {
                        imagesData.push({ data, type, label });
                    }
                }
            }
        }

        // Build forms data using utility function
        const formsData = await buildAllFormsData(char, async (url: string) => {
            if (options.useUrls) return url;
            const result = await loadImageAsBase64(url);
            return result || null;
        });

        // Only add character if it has images (either character-level or form-level)
        if (imagesData.length > 0 || formsData.length > 0) {
            allCharacterRefs.push({
                name: char.name,
                referenceImages: imagesData,
                isMain: char.isMain,
                forms: formsData.length > 0 ? formsData : undefined,
                defaultForm: form ? {
                    appearance: form.appearance || char.appearance || "",
                    clothing: form.clothing || char.clothing || "",
                    colors: form.colors || char.colors || "",
                    referenceImages: imagesData, // Default form uses the collected top-level images
                } : undefined
            });
        }
    }

    return allCharacterRefs;
}
