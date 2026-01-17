import prisma from '@/lib/infra/db';
import { generateTimelineGridDirectly } from '@/lib/image/keyframeGrid';
import { loadPublicImageAsBase64, saveImageToFile } from '@/lib/image/operations';
import { getStyleContext } from '@/lib/style/composer';

export async function generateGridAction(
    panel: any,
    episode: any,
    plan: any,
    dryRun: boolean,
    model?: string
) {
    console.log("=== STEP 2: Generating Grid Image ===");
    const startTime = Date.now();
    const stepOutput: any = { step: 2, name: "grid_image", startTime: new Date().toISOString() };

    try {
        const refImages = [];
        for (const char of episode.characters) {
            if (char.referenceImages?.length) {
                const ref = char.referenceImages.find((i: any) => i.isConfirmed && i.imageType === 'portrait') || char.referenceImages[0];
                if (ref?.imageUrl) {
                    const data = await loadPublicImageAsBase64(ref.imageUrl);
                    if (data) refImages.push({ data, mimeType: 'image/png', label: `character:${char.name}` });
                }
            }
        }

        const styleContext = getStyleContext({ ...episode, series: episode.series });
        let startFrame: string | undefined;
        if (panel.imageUrl) {
            startFrame = await loadPublicImageAsBase64(panel.imageUrl);
        }

        const gridInput = {
            phases: plan.phases,
            startFrameImageUrl: startFrame,
            referenceImages: refImages.length ? refImages : undefined,
            styleContext,
            characterDescription: episode.characters.find((c: any) => c.isMain)?.appearance || "",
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
                console.log(`✓ Grid saved: ${url}`);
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
