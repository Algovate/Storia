import { generatePanelImage } from '@/lib/ai/imageGenerator';
import { getStyleContext } from '@/lib/style/composer';
import { loadPublicImageAsBase64 } from '@/lib/image/operations';
import { getSceneLocationSetting, getSceneMood } from '@/lib/scene/utils';
import type { StepOutput } from './types';
import { savePanelImage, saveImageWithInfo, formatElapsedTime, extractErrorMessage, logImageGenerationApiCall, formatSuccessMessage, logFilePath } from './utils';
import { ImageGenerationResult } from '@/lib/ai/config';

/**
 * Load character reference image with detailed logging
 */
async function loadCharacterReferenceImage(
    mainCharacter: any,
    verbose: (message: string) => void
): Promise<string | undefined> {
    if (!mainCharacter?.referenceImages?.length) {
        if (mainCharacter) {
            verbose(`  ⚠️  No reference images found for character: ${mainCharacter.name || 'main character'}`);
        }
        return undefined;
    }

    const refImg = mainCharacter.referenceImages.find((img: any) => img.isConfirmed && img.imageType === 'portrait')
        || mainCharacter.referenceImages.find((img: any) => img.isConfirmed)
        || mainCharacter.referenceImages[0];

    if (!refImg?.imageUrl) {
        if (mainCharacter) {
            verbose(`  ⚠️  No character reference image URL found for ${mainCharacter.name || 'main character'}`);
        }
        return undefined;
    }

    const charName = mainCharacter.name || mainCharacter.seriesCharacter?.name || 'Unknown';
    const imageType = refImg.imageType || 'other';
    const isConfirmed = refImg.isConfirmed ? 'confirmed' : 'unconfirmed';
    verbose(`Loading character reference image (${charName}, ${imageType}, ${isConfirmed})...`);

    const imageData = await loadPublicImageAsBase64(refImg.imageUrl);
    if (!imageData) {
        verbose(`  ⚠️  Character reference image not available - generation will continue without it`);
        return undefined;
    }

    verbose(`  ✓ Character reference image loaded`);
    return imageData;
}

/**
 * Load scene reference image with detailed diagnostics
 * Priority: 1. SceneReferenceImage (if confirmed) > 2. EpisodeLocation.imageUrl
 */
async function loadSceneReferenceImage(
    scene: any,
    verbose: (message: string) => void
): Promise<string | undefined> {
    if (!scene) {
        return undefined;
    }

    const sceneName = scene.name || `Scene #${scene.order + 1}`;
    const sceneId = scene.id;

    // Priority 1: SceneReferenceImage (scene-specific composition)
    if (scene.referenceImage?.imageUrl && scene.referenceImage.isConfirmed) {
        verbose(`Loading scene reference image (${sceneName})...`);
        const imageData = await loadPublicImageAsBase64(scene.referenceImage.imageUrl);
        if (!imageData) {
            verbose(`  ⚠️  Scene reference image not available - generation will continue without it`);
            return undefined;
        }
        verbose(`  ✓ Scene reference image loaded (scene-specific composition)`);
        return imageData;
    }

    // Priority 2: EpisodeLocation (location consistency)
    if (scene.episodeLocation?.imageUrl) {
        const locationName = scene.episodeLocation.name || scene.episodeLocation.setting || 'location';
        verbose(`Loading scene/location reference image (${locationName})...`);
        const imageData = await loadPublicImageAsBase64(scene.episodeLocation.imageUrl);
        if (!imageData) {
            verbose(`  ⚠️  Scene/location reference image not available - generation will continue without it`);
            return undefined;
        }
        verbose(`  ✓ Scene/location reference image loaded`);
        return imageData;
    }

    // No reference image available - provide detailed diagnostics
    if (!scene.referenceImage && !scene.episodeLocation) {
        verbose(`  ⚠️  No location reference image found for scene "${sceneName}" (ID: ${sceneId})`);
        verbose(`      → Scene has no SceneReferenceImage and is not linked to an EpisodeLocation`);
        verbose(`      → Tip: Generate scene reference image or link scene to a location`);
    } else if (scene.referenceImage && !scene.referenceImage.isConfirmed) {
        verbose(`  ⚠️  No location reference image found for scene "${sceneName}" (ID: ${sceneId})`);
        verbose(`      → Scene has a SceneReferenceImage but it is not confirmed`);
        verbose(`      → Tip: Confirm the scene reference image or use EpisodeLocation instead`);
    } else if (!scene.episodeLocation) {
        verbose(`  ⚠️  No location reference image found for scene "${sceneName}" (ID: ${sceneId})`);
        verbose(`      → Scene is not linked to an EpisodeLocation`);
        verbose(`      → Tip: Link scene to a location or create a location for this scene`);
    } else if (!scene.episodeLocation.imageUrl) {
        const locationName = scene.episodeLocation.name || scene.episodeLocation.setting || 'location';
        const locationId = scene.episodeLocation.id;
        verbose(`  ⚠️  No location reference image found for scene "${sceneName}" (ID: ${sceneId})`);
        verbose(`      → Scene is linked to location "${locationName}" (ID: ${locationId})`);
        verbose(`      → Location exists but has no imageUrl`);
        verbose(`      → Tip: Generate location reference image using API or UI`);
    }

    return undefined;
}

/**
 * Load previous panel image for continuity
 */
async function loadPreviousPanelImage(
    previousPanel: any,
    verbose: (message: string) => void
): Promise<string | undefined> {
    if (!previousPanel) {
        verbose(`  No previous panel found - generation will continue without continuity reference`);
        return undefined;
    }

    if (!previousPanel.imageUrl) {
        verbose(`  ⚠️  Previous panel (Panel #${previousPanel.order}) has no image URL - generation will continue without continuity reference`);
        return undefined;
    }

    verbose(`Loading previous panel image (Panel #${previousPanel.order}) for continuity...`);
    const imageData = await loadPublicImageAsBase64(previousPanel.imageUrl);
    if (!imageData) {
        verbose(`  ⚠️  Previous panel image not available - generation will continue without it`);
        return undefined;
    }

    verbose(`  ✓ Previous panel image loaded`);
    return imageData;
}

/**
 * Load item reference images and build item contexts
 */
async function loadItemContexts(
    items: any[] | undefined,
    verbose: (message: string) => void
): Promise<Array<{ name: string; description: string; referenceImage?: string }>> {
    if (!items || items.length === 0) {
        verbose(`  No items found in panel`);
        return [];
    }

    verbose(`Loading item reference images (${items.length} item(s))...`);
    const itemContexts: Array<{ name: string; description: string; referenceImage?: string }> = [];
    let loadedCount = 0;

    for (const item of items) {
        let itemRef: string | undefined;
        if (item.imageUrl) {
            itemRef = await loadPublicImageAsBase64(item.imageUrl);
            if (itemRef) {
                loadedCount++;
                verbose(`  ✓ Item reference loaded: ${item.name}`);
            } else {
                verbose(`  ⚠️  Item reference not available: ${item.name}`);
            }
        } else {
            verbose(`  ⚠️  No image URL for item: ${item.name}`);
        }
        itemContexts.push({ name: item.name, description: item.description || "", referenceImage: itemRef });
    }

    if (loadedCount > 0) {
        verbose(`  ✓ Loaded ${loadedCount}/${items.length} item reference(s)`);
    } else {
        verbose(`  ⚠️  No item reference images loaded`);
    }

    return itemContexts;
}

/**
 * Build scene context from panel scene data
 * Matches the logic from processSinglePanel in panels/generation.ts
 * Location information now comes from EpisodeLocation only
 */
function buildSceneContext(panel: any): {
    description: string;
    mood: string | null;
    location: string | null;
} | null {
    if (!panel.scene) {
        return null;
    }

    return {
        description: panel.scene.description,
        mood: getSceneMood(panel.scene),
        // Location setting comes from EpisodeLocation only
        location: getSceneLocationSetting(panel.scene),
    };
}

/**
 * Format reference images for API logging
 */
function formatReferenceImagesForLogging(
    characterReferenceImage: string | undefined,
    sceneReferenceImage: string | undefined,
    previousPanelImage: string | undefined,
    itemContexts: Array<{ name: string; description: string; referenceImage?: string }>
): Array<{ data: string; mimeType: string; label: string }> {
    return [
        characterReferenceImage ? { data: characterReferenceImage, mimeType: 'image/png', label: 'character' } : null,
        sceneReferenceImage ? { data: sceneReferenceImage, mimeType: 'image/png', label: 'scene' } : null,
        previousPanelImage ? { data: previousPanelImage, mimeType: 'image/png', label: 'previous' } : null,
        ...itemContexts
            .filter(ctx => ctx.referenceImage)
            .map(ctx => ({
                data: ctx.referenceImage as string,
                mimeType: 'image/png',
                label: `item-${ctx.name}`
            }))
    ].filter(Boolean) as Array<{ data: string; mimeType: string; label: string }>;
}

/**
 * Save generated panel image and update step output
 */
async function saveGeneratedImage(
    imageResult: ImageGenerationResult,
    panel: any,
    stepOutput: StepOutput,
    startTime: number,
    verbose: (message: string) => void,
    success: (message: string) => void
): Promise<void> {
    if (!imageResult.imageData) {
        throw new Error("Cannot save image: No image data provided");
    }

    const filename = `panel_${panel.id}_${Date.now()}.png`;
    const savedImage = await saveImageWithInfo(
        imageResult.imageData,
        filename
    );

    // Save to artifact history (for "抽卡" backtracking)
    try {
        const { ImageArtifactService } = await import("@/lib/episode/services/imageArtifactService");
        await ImageArtifactService.saveImageArtifact({
            artifactType: "PANEL_IMAGE",
            resourceId: panel.id,
            resourceType: "panel",
            imageUrl: savedImage.url,
            thumbnailUrl: null,

            imageData: Buffer.from(imageResult.imageData, "base64"),
            prompt: imageResult.prompt || null,
            model: undefined, // Could be extracted from panel/episode config if needed
            metadata: {
                source: "cli",
            },
            episodeId: panel.episodeId,
            seriesId: undefined,
            batchId: null,
            generationIndex: null,
            setActive: false, // Let user manually select from history
        });
    } catch (error) {
        // Log error but don't fail the generation
        console.error("[saveGeneratedImage] Failed to save artifact history:", error);
    }

    // Update panel imageUrl for backward compatibility
    panel.imageUrl = savedImage.url;
    stepOutput.output = {
        success: true,
        imageUrl: savedImage.url,
        prompt: imageResult.prompt || '',
    };

    const elapsed = formatElapsedTime(startTime);
    success(formatSuccessMessage('Image saved', savedImage.fileSizeMB, elapsed));
    logFilePath(savedImage.absolutePath, verbose);
}

export async function generatePanelImageAction(
    panel: any,
    episode: any,
    previousPanel: any,
    dryRun: boolean,
    model?: string,
    logApiCalls: boolean = false
): Promise<StepOutput> {
    const { verbose, success, error: logError } = await import('@/lib/cli/utils/logger');
    const startTime = Date.now();
    const stepOutput: StepOutput = {
        step: 0,
        name: "panel_image",
        startTime: new Date().toISOString(),
    };

    try {
        verbose("Generating panel image...");
        const styleContext = getStyleContext({ ...episode, series: episode.series });

        // Load all reference images
        const mainCharacter = episode.characters.find((c: any) => c.isMain) || episode.characters[0];
        const [characterReferenceImage, sceneReferenceImage, previousPanelImage, itemContexts] = await Promise.all([
            loadCharacterReferenceImage(mainCharacter, verbose),
            loadSceneReferenceImage(panel.scene, verbose),
            loadPreviousPanelImage(previousPanel, verbose),
            loadItemContexts(panel.items, verbose),
        ]);

        stepOutput.input = { model: model || 'default' };

        if (!dryRun) {
            const targetModel = model || 'default';
            const sceneContext = buildSceneContext(panel);

            if (!panel.startFrameDescription) {
                throw new Error("Missing startFrameDescription. Cannot generate panel image.");
            }
            const startFrameDesc = panel.startFrameDescription;
            const imageResult = await generatePanelImage(
                startFrameDesc,
                panel.emotion || null,
                panel.cameraType || null,
                panel.cameraAngle || null,
                panel.dialogue || null,
                mainCharacter?.appearance || "",
                characterReferenceImage,
                sceneReferenceImage,
                previousPanelImage,
                null,
                styleContext,
                undefined,
                episode.aspectRatio || "16:9",
                panel.narration || null,
                episode.globalNegativePrompt || episode.series?.globalNegativePrompt || null,
                null, null, null, null, null,
                model,
                undefined,
                episode.id,
                sceneContext,
                itemContexts.length > 0 ? itemContexts : null,
                { timeOfDay: panel.timeOfDay, focalLength: panel.focalLength, depthOfField: panel.depthOfField }
            );

            // Log API call if enabled
            if (logApiCalls && imageResult) {
                const referenceImages = formatReferenceImagesForLogging(
                    characterReferenceImage,
                    sceneReferenceImage,
                    previousPanelImage,
                    itemContexts
                );

                await logImageGenerationApiCall(
                    episode.id,
                    panel.id,
                    targetModel,
                    episode.aspectRatio || "16:9",
                    imageResult,
                    referenceImages,
                    verbose
                );
            }

            if (imageResult.imageData) {
                await saveGeneratedImage(
                    imageResult,
                    panel,
                    stepOutput,
                    startTime,
                    verbose,
                    success
                );
            } else {
                stepOutput.output = { success: false, error: "No image data returned" };
            }
        } else {
            stepOutput.output = { dryRun: true };
        }

        stepOutput.success = true;
        stepOutput.elapsedTimeMs = Date.now() - startTime;
        return stepOutput;
    } catch (e) {
        stepOutput.success = false;
        // Only include error message, not full error object to avoid leaking base64 data
        const errorMessage = extractErrorMessage(e);
        stepOutput.error = errorMessage;
        logError(`Panel image generation failed: ${errorMessage}`);
        throw e;
    }
}
