import { generatePanelImage } from '@/lib/ai/imageGenerator';
import { getStyleContext } from '@/lib/style/composer';
import { loadPublicImageAsBase64 } from '@/lib/image/operations';
import type { StepOutput } from './types';
import { savePanelImage, formatElapsedTime, extractErrorMessage, logImageGenerationApiCall, formatSuccessMessage, logFilePath } from './utils';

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

        // Prepare character reference
        const mainCharacter = episode.characters.find((c: any) => c.isMain) || episode.characters[0];
        let characterReferenceImage: string | undefined;
        if (mainCharacter?.referenceImages?.length) {
            const refImg = mainCharacter.referenceImages.find((img: any) => img.isConfirmed && img.imageType === 'portrait')
                || mainCharacter.referenceImages.find((img: any) => img.isConfirmed)
                || mainCharacter.referenceImages[0];
            if (refImg?.imageUrl) {
                const charName = mainCharacter.name || mainCharacter.seriesCharacter?.name || 'Unknown';
                const imageType = refImg.imageType || 'other';
                const isConfirmed = refImg.isConfirmed ? 'confirmed' : 'unconfirmed';
                verbose(`Loading character reference image (${charName}, ${imageType}, ${isConfirmed})...`);
                characterReferenceImage = await loadPublicImageAsBase64(refImg.imageUrl);
                if (!characterReferenceImage) {
                    verbose(`  ⚠️  Character reference image not available - generation will continue without it`);
                } else {
                    verbose(`  ✓ Character reference image loaded`);
                }
            } else if (mainCharacter) {
                verbose(`  ⚠️  No character reference image URL found for ${mainCharacter.name || 'main character'}`);
            }
        } else if (mainCharacter) {
            verbose(`  ⚠️  No reference images found for character: ${mainCharacter.name || 'main character'}`);
        }

        // Scene reference
        let sceneReferenceImage: string | undefined;
        if (panel.scene?.episodeLocation?.imageUrl) {
            const locationName = panel.scene.episodeLocation.name || panel.scene.episodeLocation.setting || 'location';
            verbose(`Loading scene/location reference image (${locationName})...`);
            sceneReferenceImage = await loadPublicImageAsBase64(panel.scene.episodeLocation.imageUrl);
            if (!sceneReferenceImage) {
                verbose(`  ⚠️  Scene/location reference image not available - generation will continue without it`);
            } else {
                verbose(`  ✓ Scene/location reference image loaded`);
            }
        } else if (panel.scene) {
            verbose(`  ⚠️  No location reference image found for scene`);
        }

        // Previous panel
        let previousPanelImage: string | undefined;
        if (previousPanel?.imageUrl) {
            const { verbose } = await import('@/lib/cli/utils/logger');
            verbose(`Loading previous panel image (Panel #${previousPanel.order}) for continuity...`);
            previousPanelImage = await loadPublicImageAsBase64(previousPanel.imageUrl);
            if (!previousPanelImage) {
                verbose(`  ⚠️  Previous panel image not available - generation will continue without it`);
            } else {
                verbose(`  ✓ Previous panel image loaded`);
            }
        }

        // Item contexts
        const itemContexts = [];
        if (panel.items && panel.items.length > 0) {
            verbose(`Loading item reference images (${panel.items.length} item(s))...`);
            let loadedCount = 0;
            for (const item of panel.items) {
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
                verbose(`  ✓ Loaded ${loadedCount}/${panel.items.length} item reference(s)`);
            } else {
                verbose(`  ⚠️  No item reference images loaded`);
            }
        } else {
            verbose(`  No items found in panel`);
        }

        stepOutput.input = { model: model || 'default' };

        if (!dryRun) {
            const targetModel = model || 'default';
            
            const imageResult = await generatePanelImage(
                panel.action || "",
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
                !!previousPanelImage,
                episode.aspectRatio || "16:9",
                panel.narration || null,
                episode.globalNegativePrompt || episode.series?.globalNegativePrompt || null,
                null, null, null, null, null,
                model,
                undefined,
                episode.id,
                panel.scene ? {
                    description: panel.scene.description,
                    mood: panel.scene.mood,
                    location: panel.scene.episodeLocation?.setting || panel.scene.setting
                } : null,
                itemContexts.length ? itemContexts : null,
                { timeOfDay: panel.timeOfDay, focalLength: panel.focalLength, depthOfField: panel.depthOfField }
            );

            // Log API call if enabled
            if (logApiCalls && imageResult) {
                const referenceImages = [
                    characterReferenceImage ? { data: characterReferenceImage, mimeType: 'image/png', label: 'character' } : null,
                    sceneReferenceImage ? { data: sceneReferenceImage, mimeType: 'image/png', label: 'scene' } : null,
                    previousPanelImage ? { data: previousPanelImage, mimeType: 'image/png', label: 'previous' } : null,
                    ...itemContexts.filter(ctx => ctx.referenceImage).map(ctx => ({
                        data: ctx.referenceImage!,
                        mimeType: 'image/png',
                        label: `item-${ctx.name}`
                    }))
                ].filter(Boolean) as Array<{ data: string; mimeType: string; label: string }>;
                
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
                const filename = `panel_${panel.id}_${Date.now()}.png`;
                const savedImage = await savePanelImage(
                    imageResult.imageData,
                    panel.id,
                    filename
                );
                
                panel.imageUrl = savedImage.url; // Update local
                stepOutput.output = {
                    success: true,
                    imageUrl: savedImage.url,
                    prompt: imageResult.prompt,
                };

                const elapsed = formatElapsedTime(startTime);
                success(formatSuccessMessage('Image saved', savedImage.fileSizeMB, elapsed));
                logFilePath(savedImage.absolutePath, verbose);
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
