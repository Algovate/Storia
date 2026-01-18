import prisma from '@/lib/infra/db';
import { generateTimelineGridDirectly } from '@/lib/image/keyframeGrid';
import { getStyleContext } from '@/lib/style/composer';
import { collectPanelReferenceImages } from '@/lib/video/referenceCollector';
import type { PanelWithRelations, EpisodeWithRelations } from '@/lib/video/referenceCollector';
import type { ShotTimelinePlan } from '@/types/keyframes';
import type { StepOutput } from './types';
import { saveImageWithInfo, formatElapsedTime, extractErrorMessage, logImageGenerationApiCall, formatSuccessMessage, logFilePath } from './utils';

/**
 * Determines the label for a reference image based on its source
 */
function determineImageLabel(
    url: string,
    panel: PanelWithRelations,
    episode: EpisodeWithRelations
): string {
    // Check if it's a character reference
    const character = episode.characters.find(
        (c) =>
            c.referenceImages?.some((img) => img.imageUrl === url) ||
            c.seriesCharacter?.imageUrl === url
    );
    if (character) {
        return `character:${character.name || 'unknown'}`;
    }

    // Check if it's a scene/location reference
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
 */
function buildReferenceImages(
    referenceImageUrls: string[],
    panel: PanelWithRelations,
    episode: EpisodeWithRelations
): Array<{ data: string; mimeType: string; label: string }> {
    return referenceImageUrls
        .filter((url) => url && url !== panel.imageUrl) // Remove panel.imageUrl to avoid duplication
        .filter((url, index, self) => self.indexOf(url) === index) // Remove duplicates
        .map((url, index) => ({
            data: url, // Pass URL directly - provider will convert to base64
            mimeType: 'image/png',
            label: determineImageLabel(url, panel, episode) || `ref_${index + 1}`,
        }));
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
    logApiCalls: boolean = false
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

        // Log what was collected for debugging
        const totalUrls = referenceImageUrls.length;
        const nonPanelUrls = referenceImageUrls.filter((url) => url !== panel.imageUrl).length;
        if (totalUrls > 0) {
            verbose(
                `Collected ${totalUrls} reference image URL(s) (${nonPanelUrls} excluding panel image)`
            );
        }

        // Build reference images array
        // Note: Pass URLs directly - the provider will handle conversion
        // (supports both local /public paths and remote HTTP/HTTPS URLs)
        const referenceImages = buildReferenceImages(referenceImageUrls, panel, episode);

        // Prepare style context
        const styleContext = getStyleContext({ ...episode, series: episode.series });

        // Prepare grid generation input
        const gridInput = {
            phases: plan.phases,
            startFrameImageUrl: panel.imageUrl || undefined, // Pass URL directly - provider will convert to base64
            referenceImages: referenceImages.length > 0 ? referenceImages : undefined,
            styleContext,
            characterDescription: episode.characters.find((c) => c.isMain)?.appearance || "",
            aspectRatio: episode.aspectRatio || "16:9",
            imageGenModel: model,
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
