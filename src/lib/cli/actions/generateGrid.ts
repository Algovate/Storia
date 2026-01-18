import prisma from '@/lib/infra/db';
import { generateTimelineGridDirectly } from '@/lib/image/keyframeGrid';
import { saveImageToFile, getImageFilePath } from '@/lib/image/operations';
import { getStyleContext } from '@/lib/style/composer';
import { collectPanelReferenceImages } from '@/lib/video/referenceCollector';
import type { PanelWithRelations, EpisodeWithRelations } from '@/lib/video/referenceCollector';
import type { ShotTimelinePlan } from '@/types/keyframes';

interface StepOutput {
    step: number;
    name: string;
    startTime: string;
    success?: boolean;
    elapsedTimeMs?: number;
    output?: unknown;
    error?: string;
}

export async function generateGridAction(
    panel: PanelWithRelations,
    episode: EpisodeWithRelations,
    plan: ShotTimelinePlan,
    dryRun: boolean,
    model?: string
): Promise<StepOutput> {
    console.log("=== STEP 2: Generating Grid Image ===");
    const startTime = Date.now();
    const stepOutput: StepOutput = { step: 2, name: "grid_image", startTime: new Date().toISOString() };

    try {
        // Collect all reference images using the proper collector function
        // This includes: characters on screen, scene/location, items
        const referenceImageUrls = collectPanelReferenceImages(panel, episode);
        
        // Log what was collected for debugging
        const totalUrls = referenceImageUrls.length;
        const nonPanelUrls = referenceImageUrls.filter(url => url !== panel.imageUrl).length;
        if (totalUrls > 0) {
            console.log(`[generateGridAction] Collected ${totalUrls} reference image URL(s) (${nonPanelUrls} excluding panel image)`);
        }

        // Convert URLs to reference image format (excluding panel.imageUrl which is passed separately as startFrame)
        // Note: Pass URLs directly - the provider will handle conversion (supports both local /public paths and remote HTTP/HTTPS URLs)
        const referenceImages = referenceImageUrls
            .filter((url) => url && url !== panel.imageUrl) // Remove panel.imageUrl to avoid duplication
            .filter((url, index, self) => self.indexOf(url) === index) // Remove other duplicates
            .map((url, index) => {
                // Determine label based on URL source
                let label = 'other';
                if (episode.characters.some(c => 
                    c.referenceImages?.some(img => img.imageUrl === url) ||
                    c.seriesCharacter?.imageUrl === url
                )) {
                    const char = episode.characters.find(c => 
                        c.referenceImages?.some(img => img.imageUrl === url) ||
                        c.seriesCharacter?.imageUrl === url
                    );
                    label = `character:${char?.name || 'unknown'}`;
                } else if (panel.scene?.episodeLocation?.imageUrl === url) {
                    label = `scene:${panel.scene.episodeLocation.name || 'location'}`;
                } else if (panel.scene?.items?.some(item => item.imageUrl === url) ||
                          panel.items?.some(item => item.imageUrl === url)) {
                    const item = panel.scene?.items?.find(item => item.imageUrl === url) ||
                                panel.items?.find(item => item.imageUrl === url);
                    label = `item:${item?.name || 'unknown'}`;
                }
                
                return {
                    data: url, // Pass URL directly - provider will convert to base64
                    mimeType: 'image/png',
                    label: label || `ref_${index + 1}`
                };
            });

        const styleContext = getStyleContext({ ...episode, series: episode.series });

        const gridInput = {
            phases: plan.phases,
            startFrameImageUrl: panel.imageUrl, // Pass URL directly - provider will convert to base64
            referenceImages: referenceImages.length > 0 ? referenceImages : undefined,
            styleContext,
            characterDescription: episode.characters.find((c) => c.isMain)?.appearance || "",
            aspectRatio: episode.aspectRatio || "16:9",
            imageGenModel: model,
        };

        if (!dryRun) {
            const result = await generateTimelineGridDirectly(plan.phases, gridInput);
            if (result.imageData) {
                const filename = `shot_timeline_grid_${panel.id}_${Date.now()}.png`;
                const url = await saveImageToFile(result.imageData, filename);
                await prisma.panel.update({
                    where: { id: panel.id },
                    data: { shotTimelineGridImageUrl: url, shotTimelineGridUpdatedAt: new Date() }
                });
                const absolutePath = getImageFilePath(url);
                console.log(`✓ Grid saved: ${absolutePath}`);
                stepOutput.output = { success: true, imageUrl: url, prompt: result.prompt };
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
        const errorMessage = e instanceof Error ? e.message : String(e);
        stepOutput.error = errorMessage;
        console.error("Step 2 failed:", errorMessage);
        throw e;
    }
}
