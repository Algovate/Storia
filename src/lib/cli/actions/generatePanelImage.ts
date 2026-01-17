import prisma from '@/lib/infra/db';
import { generatePanelImage } from '@/lib/ai/imageGenerator';
import { getStyleContext } from '@/lib/style/composer';
import { loadPublicImageAsBase64, saveImageToFile } from '@/lib/image/operations';

export async function generatePanelImageAction(
    panel: any,
    episode: any,
    previousPanel: any,
    dryRun: boolean,
    model?: string
) {
    console.log("=== STEP 0: Generating Panel Image ===");
    const startTime = Date.now();
    const stepOutput: any = { step: 0, name: "panel_image", startTime: new Date().toISOString() };

    try {
        const styleContext = getStyleContext({ ...episode, series: episode.series });

        // Prepare character reference
        const mainCharacter = episode.characters.find((c: any) => c.isMain) || episode.characters[0];
        let characterReferenceImage: string | undefined;
        if (mainCharacter?.referenceImages?.length) {
            const refImg = mainCharacter.referenceImages.find((img: any) => img.isConfirmed && img.imageType === 'portrait')
                || mainCharacter.referenceImages.find((img: any) => img.isConfirmed)
                || mainCharacter.referenceImages[0];
            if (refImg?.imageUrl) characterReferenceImage = await loadPublicImageAsBase64(refImg.imageUrl);
        }

        // Scene reference
        let sceneReferenceImage: string | undefined;
        if (panel.scene?.episodeLocation?.imageUrl) {
            sceneReferenceImage = await loadPublicImageAsBase64(panel.scene.episodeLocation.imageUrl);
        }

        // Previous panel
        let previousPanelImage: string | undefined;
        if (previousPanel?.imageUrl) {
            previousPanelImage = await loadPublicImageAsBase64(previousPanel.imageUrl);
        }

        // Item contexts
        const itemContexts = [];
        for (const item of panel.items) {
            let itemRef: string | undefined;
            if (item.imageUrl) itemRef = await loadPublicImageAsBase64(item.imageUrl);
            itemContexts.push({ name: item.name, description: item.description || "", referenceImage: itemRef });
        }

        stepOutput.input = { model: model || 'default' };

        if (!dryRun) {
            console.log("Generating panel image...");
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

            if (imageResult.imageData) {
                const filename = `panel_${panel.id}_${Date.now()}.png`;
                const imageUrl = await saveImageToFile(imageResult.imageData, filename);
                await prisma.panel.update({ where: { id: panel.id }, data: { imageUrl } });
                panel.imageUrl = imageUrl; // Update local
                stepOutput.output = { success: true, imageUrl, prompt: imageResult.prompt };
                console.log(`✓ Image saved: ${imageUrl}`);
            } else {
                stepOutput.output = { success: false, error: "No image data returned" };
            }
        } else {
            stepOutput.output = { dryRun: true };
        }

        stepOutput.success = true;
        return stepOutput;
    } catch (e) {
        stepOutput.success = false;
        stepOutput.error = String(e);
        console.error("Step 0 failed", e);
        throw e;
    }
}
