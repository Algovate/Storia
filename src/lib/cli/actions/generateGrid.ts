import prisma from '@/lib/infra/db';
import { generateTimelineGridDirectly, type GridLayoutOption } from '@/lib/image/keyframeGrid';
import { getStyleContext } from '@/lib/style/composer';
import { collectPanelReferenceImages } from '@/lib/video/referenceCollector';
import type { PanelWithRelations, EpisodeWithRelations } from '@/lib/video/referenceCollector';
import type { ShotTimelinePlan } from '@/types/keyframes';
import type { StepOutput } from './types';
import { saveImageWithInfo, formatElapsedTime, extractErrorMessage, logImageGenerationApiCall, formatSuccessMessage, logFilePath } from './utils';
import { getSceneLocationName } from '@/lib/scene/utils';
import { loadImageAsBase64 } from '@/lib/panels/serverUtils';

import type { ReferenceImageLabel } from '@/lib/image/keyframeGrid';

/**
 * Determines the label for a reference image based on its source
 * Returns a properly typed ReferenceImageLabel
 */
function determineImageLabel(
    url: string,
    panel: PanelWithRelations,
    episode: EpisodeWithRelations
): ReferenceImageLabel {
    // Check if it's a character reference
    const character = episode.characters.find(
        (c) =>
            (c.defaultForm && (
                c.defaultForm.faceSheetImageUrl === url ||
                c.defaultForm.threeViewImageUrl === url ||
                c.defaultForm.actionPoseImageUrl === url ||
                c.defaultForm.outfitDesignImageUrl === url ||
                c.defaultForm.itemDesignImageUrl === url
            )) ||
            c.seriesCharacter?.imageUrl === url
    );
    if (character) {
        return `character:${character.name || 'unknown'}`;
    }

    // Check if it's a scene/location reference
    // Priority: referenceImage > episodeLocation
    if (panel.scene?.referenceImage?.imageUrl === url) {
        return `scene:${panel.scene.name || getSceneLocationName(panel.scene) || 'scene'}`;
    }
    if (panel.scene?.episodeLocation?.imageUrl === url) {
        return `scene:${panel.scene.episodeLocation.name || 'location'}`;
    }

    // Check if it's an item reference
    const item =
        panel.scene?.items?.find((item) => item.imageUrl === url) ||
        panel.items?.find((item) => item.imageUrl === url);
    if (item) {
        return `item:${item.name || 'unknown'}`;
    }

    return 'other';
}

/**
 * Builds reference images array from collected URLs
 * Converts URLs to base64 data for provider compatibility
 * Exported for reuse in API routes
 */
export async function buildReferenceImages(
    referenceImageUrls: string[],
    panel: PanelWithRelations,
    episode: EpisodeWithRelations
): Promise<Array<{ data: string; mimeType: string; label: ReferenceImageLabel }>> {
    const uniqueUrls = referenceImageUrls
        .filter((url) => url && url !== panel.imageUrl) // Remove panel.imageUrl to avoid duplication
        .filter((url, index, self) => self.indexOf(url) === index); // Remove duplicates

    const results: Array<{ data: string; mimeType: string; label: ReferenceImageLabel }> = [];

    for (const url of uniqueUrls) {
        const imageData = await loadImageAsBase64(url);
        if (imageData) {
            const label = determineImageLabel(url, panel, episode);
            results.push({
                data: imageData,
                mimeType: 'image/png',
                label,
            });
        } else {
            const { logger: warnLogger } = await import('@/lib/infra/logger');
            warnLogger.warn('[buildReferenceImages] Failed to load reference image', {
                url,
                context: 'buildReferenceImages'
            });
        }
    }

    return results;
}

/**
 * Saves the generated grid image to file and updates the panel
 */
async function saveGridImage(
    imageData: string,
    panelId: string
): Promise<{ url: string; absolutePath: string; fileSizeMB: string }> {
    const filename = `shot_timeline_grid_${panelId}_${Date.now()}.png`;
    const savedImage = await saveImageWithInfo(imageData, filename);

    // Update panel in database
    await prisma.panel.update({
        where: { id: panelId },
        data: {
            shotTimelineGridImageUrl: savedImage.url,
            shotTimelineGridUpdatedAt: new Date(),
        },
    });

    return savedImage;
}

export async function generateGridAction(
    panel: PanelWithRelations,
    episode: EpisodeWithRelations,
    plan: ShotTimelinePlan,
    dryRun: boolean,
    model?: string,
    logApiCalls: boolean = false,
    prependBlackFrame: boolean = false,
    layout?: GridLayoutOption
): Promise<StepOutput> {
    const { section, verbose, success, error: logError, isVerbose } = await import('@/lib/cli/utils/logger');
    if (isVerbose()) {
        section("=== STEP 2: Generating Grid Image ===");
    }

    const startTime = Date.now();
    const stepOutput: StepOutput = {
        step: 2,
        name: "grid_image",
        startTime: new Date().toISOString(),
    };

    try {
        // Collect all reference images using the proper collector function
        // This includes: characters on screen, scene/location, items
        const referenceImageUrls = collectPanelReferenceImages(panel, episode);

        // Log what was collected for debugging with detailed breakdown
        const totalUrls = referenceImageUrls.length;
        const nonPanelUrls = referenceImageUrls.filter((url) => url !== panel.imageUrl).length;

        if (totalUrls > 0) {
            verbose(`Collected ${totalUrls} reference image URL(s) (${nonPanelUrls} excluding panel image)`);

            // Categorize reference images for detailed breakdown
            const characterUrls = new Set<string>();
            const locationUrls = new Set<string>();
            const itemUrls = new Set<string>();

            // Identify character references
            if (episode?.characters) {
                for (const char of episode.characters) {
                    const f = char.defaultForm;
                    const bestImage = f && (
                        f.faceSheetImageUrl ||
                        f.threeViewImageUrl ||
                        f.actionPoseImageUrl ||
                        f.outfitDesignImageUrl ||
                        f.itemDesignImageUrl
                    );
                    const url = bestImage || char.seriesCharacter?.imageUrl;
                    if (url && referenceImageUrls.includes(url)) {
                        characterUrls.add(url);
                    }
                }
            }

            // Identify location reference
            // Priority: referenceImage > episodeLocation
            if (panel.scene?.referenceImage?.imageUrl && referenceImageUrls.includes(panel.scene.referenceImage.imageUrl)) {
                locationUrls.add(panel.scene.referenceImage.imageUrl);
            } else if (panel.scene?.episodeLocation?.imageUrl && referenceImageUrls.includes(panel.scene.episodeLocation.imageUrl)) {
                locationUrls.add(panel.scene.episodeLocation.imageUrl);
            }

            // Identify item references
            const allItems = [...(panel.scene?.items || []), ...(panel.items || [])];
            for (const item of allItems) {
                if (item.imageUrl && referenceImageUrls.includes(item.imageUrl)) {
                    itemUrls.add(item.imageUrl);
                }
            }

            // Show breakdown
            if (characterUrls.size > 0 || locationUrls.size > 0 || itemUrls.size > 0) {
                const parts: string[] = [];
                if (characterUrls.size > 0) parts.push(`${characterUrls.size} character(s)`);
                if (locationUrls.size > 0) parts.push(`${locationUrls.size} location(s)`);
                if (itemUrls.size > 0) parts.push(`${itemUrls.size} item(s)`);
                await verbose(`  Breakdown: ${parts.join(', ')}`);
            }
        } else {
            verbose(`No reference images collected`);
        }

        // Build reference images array with base64 data
        const referenceImages = await buildReferenceImages(referenceImageUrls, panel, episode);

        // Prepare style context
        const styleContext = getStyleContext({ ...episode, series: episode.series });

        // Prepare grid generation input
        const gridInput = {
            phases: plan.phases,
            startFrameImageUrl: panel.imageUrl || undefined, // URL will be converted to base64 by generateTimelineGridDirectly
            startFrameDescription: panel.startFrameDescription ?? undefined,
            referenceImages: referenceImages.length > 0 ? referenceImages : undefined,
            styleContext,
            characterDescription: episode.characters.find((c) => c.isMain)?.appearance || "",
            aspectRatio: episode.aspectRatio || "16:9",
            imageGenModel: model,
            prependBlackFrame,
            layout,
        };

        if (!dryRun) {
            const targetModel = model || 'default';

            // Generate grid image
            const result = await generateTimelineGridDirectly(plan.phases, gridInput);

            // Log API call if enabled
            if (logApiCalls && result) {
                await logImageGenerationApiCall(
                    episode.id,
                    panel.id,
                    targetModel,
                    episode.aspectRatio || "16:9",
                    {
                        prompt: result.prompt,
                        imageData: result.imageData,
                        mimeType: result.mimeType,
                        referenceImages: result.referenceImages
                    },
                    referenceImages,
                    verbose
                );
            }

            if (result.imageData) {
                // Save grid image and update panel
                const savedImage = await saveGridImage(result.imageData, panel.id);

                // Save to artifact history (for "抽卡" backtracking)
                try {
                    const { ImageArtifactService } = await import("@/lib/episode/services/imageArtifactService");
                    // Note: batchId and generationIndex would come from metadata if available
                    await ImageArtifactService.saveImageArtifact({
                        artifactType: "GRID_IMAGE",
                        resourceId: panel.id,
                        resourceType: "panel",
                        imageUrl: savedImage.url,
                        thumbnailUrl: null,
                        prompt: result.prompt || null,
                        model: targetModel || null,
                        metadata: {
                            layout: layout || undefined,
                            prependBlackFrame: prependBlackFrame || undefined,
                        },
                        episodeId: episode.id,
                        seriesId: episode.seriesId || null,
                        batchId: null, // Could be passed from metadata if available
                        generationIndex: null,
                        setActive: false, // Let user manually select from history
                    });
                } catch (error) {
                    // Log error but don't fail the generation
                    const { logger: errorLogger } = await import('@/lib/infra/logger');
                    errorLogger.error("[generateGridAction] Failed to save artifact history", {
                        context: 'generateGridAction',
                        panelId: panel.id,
                        episodeId: episode.id,
                        error: error instanceof Error ? error.message : String(error)
                    });
                }

                // Log success with file details
                const elapsed = formatElapsedTime(startTime);
                success(formatSuccessMessage('Grid saved', savedImage.fileSizeMB, elapsed));
                logFilePath(savedImage.absolutePath, verbose);

                stepOutput.output = {
                    success: true,
                    imageUrl: savedImage.url,
                    prompt: result.prompt,
                };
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
        logError(`Step 2 failed: ${errorMessage}`);
        throw e;
    }
}
