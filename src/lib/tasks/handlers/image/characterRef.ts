import prisma from "@/lib/infra/db";
import type { AsyncTask } from "@prisma/client";
import type { ImageGenerationResult } from "@/lib/ai/config";
import { loadStyleReferenceImages, isTaskCancelled, saveImageWithThumbnail, completeImageTask, handleResourceNotFound, loadEpisodeWithSeries, getEpisodeStyleContext } from "./utils";

interface CharacterRefTaskMetadata {
    characterId: string;
    characterName: string;
    appearance: string;
    clothing: string;
    colors: string;
    improvementNote?: string;
    styleReferenceImageUrl?: string; // Legacy: single image URL (for backward compatibility)
    styleReferenceImageUrls?: string[]; // New: array of image URLs (supports multiple)
    isMain?: boolean;
    hasExistingRef?: boolean;
    imageGenModel?: string;
    imageEditModel?: string;
    imageType?: string;
    formId?: string; // Optional: target specific form
    [key: string]: unknown;
}

export async function processCharacterRefTask(task: AsyncTask, metadata: Record<string, unknown>) {
    const {
        characterId,
        characterName,
        appearance,
        clothing,
        colors,
        improvementNote,
        styleReferenceImageUrl,
        isMain,
        hasExistingRef,
        imageGenModel,
        imageEditModel,
        styleReferenceImageUrls: metadataStyleReferenceImageUrls,
        imageType: metadataImageType,
        formId: metadataFormId
    } = metadata as unknown as CharacterRefTaskMetadata;

    if (!characterId) {
        throw new Error("Missing characterId for Character Reference generation");
    }

    const episode = await loadEpisodeWithSeries(
        task.episodeId,
        { imageGenModel: true, imageEditModel: true },
        "Character Reference generation"
    );

    // 1. Verify character exists before expensive operations
    const character = await prisma.character.findUnique({
        where: { id: characterId as string },
        include: {
            defaultForm: true
        } as any
    }) as any;

    if (!character) {
        return await handleResourceNotFound(task.id, "Character", characterId as string, "processCharacterRefTask");
    }

    // 2. Check for CANCELLATION before expensive operations
    if (await isTaskCancelled(task.id)) {
        return { taskId: task.id, status: "CANCELLED", updated: true };
    }

    // 3. Load style reference images (support multiple)
    // Priority: 1. From metadata (styleReferenceImageUrls), 2. From series, 3. Legacy single image
    const styleReferenceImageDataArray = await loadStyleReferenceImages(
        episode.styleReferenceImages,
        episode.series?.styleReferenceImages,
        metadataStyleReferenceImageUrls && Array.isArray(metadataStyleReferenceImageUrls) ? metadataStyleReferenceImageUrls : undefined,
        styleReferenceImageUrl,
        "processCharacterRefTask"
    );

    // 4. Check for CANCELLATION before expensive image generation
    if (await isTaskCancelled(task.id)) {
        return { taskId: task.id, status: "CANCELLED", updated: true };
    }

    // 5.1. Resolve Target Form ID early
    // If formId is provided in metadata, use it. Otherwise, use defaultFormId.
    let targetFormId = metadataFormId;
    if (!targetFormId) {
        // Fallback to default form logic
        targetFormId = character.defaultFormId;

        // If still no default form (should be rare if earlier checks passed, but safe to handle)
        if (!targetFormId) {
            const newForm = await prisma.characterForm.create({
                data: {
                    characterId: character.id,
                    name: "默认形态",
                    description: "初始形态",
                    appearance: character.appearance,
                    clothing: character.clothing,
                    colors: character.colors,
                    order: 0,
                }
            });
            targetFormId = newForm.id;
            // Link as default
            await prisma.character.update({
                where: { id: character.id },
                data: { defaultFormId: targetFormId } as any
            });
        }
    }

    // Safety check
    if (!targetFormId) throw new Error("Failed to resolve Target Form ID");

    // 5.2. Smart routing: use image edit model if improvement note provided and has existing image
    let result: ImageGenerationResult;
    if (improvementNote && hasExistingRef) {
        console.log(`[processCharacterRefTask] Using image EDIT model for improvement: "${improvementNote}"`);

        // Load the TARGET form
        const form = await prisma.characterForm.findUnique({ where: { id: targetFormId } });
        if (!form) throw new Error(`Target form ${targetFormId} not found`);

        const currentImageUrl = form.faceSheetImageUrl || form.threeViewImageUrl; // Fallback

        if (!currentImageUrl) {
            throw new Error("Cannot edit: no existing reference image found on target form despite hasExistingRef=true");
        }

        // Check cancellation before loading existing image
        if (await isTaskCancelled(task.id)) {
            return { taskId: task.id, status: "CANCELLED", updated: true };
        }

        const { loadPublicImageAsBase64 } = await import("@/lib/image/operations");
        const currentImageData = await loadPublicImageAsBase64(currentImageUrl);

        if (!currentImageData) {
            throw new Error(`Failed to load existing reference image from ${currentImageUrl}`);
        }

        const { editReferenceImage } = await import("@/lib/ai/imageGenerator");
        // improvementNote is guaranteed to exist due to if condition
        const editNote = improvementNote;
        if (!editNote) {
            throw new Error("Improvement note is required for edit mode");
        }
        result = await editReferenceImage(
            currentImageData,
            editNote,
            getEpisodeStyleContext(episode),
            task.episodeId,
            imageEditModel || (episode as any).imageEditModel || (episode.series as any)?.imageEditModel || undefined
        );
    } else {
        console.log(`[processCharacterRefTask] Using standard image GENERATION model`);

        // Standard generation flow - START WITH FACE SHEET
        const { generateReferenceImage } = await import("@/lib/ai/imageGenerator");
        result = await generateReferenceImage(
            characterName,
            appearance,
            clothing,
            colors,
            getEpisodeStyleContext(episode),
            styleReferenceImageDataArray.length > 0 ? styleReferenceImageDataArray : undefined,
            imageGenModel,
            improvementNote,
            task.episodeId,
            {
                outputInstruction: "Create a detailed face close-up character reference sheet. Focus on facial features and expression. Front view portrait. High quality."
            }
        );
    }

    if (!result) throw new Error("Image generation failed to produce result");

    // Guard: Character reference generation does not support async image generation
    if (!result.imageData) {
        throw new Error(
            result.taskId
                ? `Async image generation (taskId: ${result.taskId}) is not supported in character reference workflow. Please use a synchronous model.`
                : "Image generation returned no data"
        );
    }

    // 6. Save image
    // Declare variables for scope visibility
    let savedImageUrl: string;
    let thumbnailUrl: string | null = null;

    try {
        const saveRes = await saveImageWithThumbnail(
            result.imageData,
            characterId,
            "ref_",
            "processCharacterRefTask"
        );
        savedImageUrl = saveRes.savedImageUrl;
        thumbnailUrl = saveRes.thumbnailUrl || null;
    } catch (e) {
        throw new Error("Failed to save generated image: " + e);
    }

    // 7. Check for CANCELLATION before database updates
    if (await isTaskCancelled(task.id)) {
        return { taskId: task.id, status: "CANCELLED", updated: true, resultUrl: savedImageUrl };
    }

    // 8. Create new reference image attached to Target Form
    const imageType = metadataImageType || "three_view";

    // targetFormId logic handled above in Block 5.1
    const formId = targetFormId;

    // Map image type to field name
    const typeToFieldMap: Record<string, string> = {
        sheet: "faceSheetImageUrl",
        three_view: "threeViewImageUrl",
        item_design: "itemDesignImageUrl",
        action_pose: "actionPoseImageUrl",
        outfit_design: "outfitDesignImageUrl",
        facial_expression: "faceSheetImageUrl"
    };
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const targetField = typeToFieldMap[imageType] || "faceSheetImageUrl";

    // Update the direct field on CharacterForm
    // 'result' is now the FACE SHEET
    const updateData: any = {};
    updateData["faceSheetImageUrl"] = savedImageUrl as string;

    // --- SEQUENTIAL GENERATION: Three-View based on Face ---
    if (imageType === "three_view" && result.imageData) {
        const threeViewUrl = await generateAndSaveThreeView({
            characterName,
            appearance,
            clothing,
            colors,
            episode,
            faceSheetImageData: result.imageData,
            imageGenModel,
            improvementNote,
            task,
            characterId,
            isMain,
            metadata
        });

        if (threeViewUrl) {
            updateData["threeViewImageUrl"] = threeViewUrl;
        }
    }
    // ---------------------------------------------------

    await prisma.characterForm.update({
        where: { id: formId },
        data: updateData
    });

    // 9. Save to artifact history (for "抽卡" backtracking)
    try {
        const { ImageArtifactService } = await import("@/lib/episode/services/imageArtifactService");
        const batchId = (metadata.batchId as string | undefined) || undefined;
        const generationIndex = typeof metadata.generationIndex === "number" ? metadata.generationIndex : undefined;

        await ImageArtifactService.saveImageArtifact({
            artifactType: "CHARACTER_REFERENCE",
            resourceId: characterId as string,
            resourceType: "character",
            imageUrl: savedImageUrl as string,
            thumbnailUrl: thumbnailUrl || null,
            prompt: result.prompt || null,
            model: imageGenModel || imageEditModel || null,
            metadata: {
                imageType,
                isMain: isMain || false,
                improvementNote: improvementNote || undefined,
            },
            episodeId: task.episodeId,
            seriesId: episode.seriesId || null,
            batchId: batchId || null,
            generationIndex: generationIndex || null,
            setActive: false, // Let user manually select from history
        });
    } catch (error) {
        // Log error but don't fail the task
        console.error("[processCharacterRefTask] Failed to save artifact history:", error);
    }

    // 10. Clear panels if regenerating main character
    if (hasExistingRef && isMain) {
        await prisma.panel.updateMany({
            where: { episodeId: task.episodeId, imageUrl: { not: null } },
            data: { imageUrl: null, imageData: null, status: "PENDING" },
        });
    }

    // 11. Check for CANCELLATION before finalizing
    if (await isTaskCancelled(task.id)) {
        return { taskId: task.id, status: "CANCELLED", updated: true, resultUrl: savedImageUrl };
    }

    // 12. Complete task
    await completeImageTask(task.id, task.episodeId, savedImageUrl, metadata, null);

    return { taskId: task.id, status: "SUCCEEDED", updated: true, resultUrl: savedImageUrl };
}

async function generateAndSaveThreeView(params: {
    characterName: string;
    appearance: string;
    clothing: string;
    colors: string;
    episode: any;
    faceSheetImageData: string;
    imageGenModel?: string;
    improvementNote?: string;
    task: AsyncTask;
    characterId: string;
    isMain?: boolean;
    metadata: Record<string, unknown>;
}): Promise<string | null> {
    try {
        console.log("[processCharacterRefTask] Generating consistent Three-View from Face Sheet...");

        const { generateReferenceImage: genRef } = await import("@/lib/ai/imageGenerator");

        // Use the just-generated Face as a CHARACTER REFERENCE
        const threeViewResult = await genRef(
            params.characterName,
            params.appearance,
            params.clothing,
            params.colors,
            getEpisodeStyleContext(params.episode),
            [params.faceSheetImageData], // Pass the face base64 as reference
            params.imageGenModel,
            params.improvementNote,
            params.task.episodeId,
            {
                referenceType: "character",
                outputInstruction: "Create a professional character design sheet including three views: Front view, Side view, and Back view. Full body character reference. Maintain character consistency with the reference image."
            }
        );

        if (threeViewResult && threeViewResult.imageData) {
            // Save the Three-View
            const threeViewSaveRes = await saveImageWithThumbnail(
                threeViewResult.imageData,
                params.characterId,
                "ref_3view_",
                "processCharacterRefTask_3View"
            );

            // Save secondary artifact
            try {
                const { ImageArtifactService } = await import("@/lib/episode/services/imageArtifactService");
                const batchId = (params.metadata.batchId as string | undefined) || undefined;

                await ImageArtifactService.saveImageArtifact({
                    artifactType: "CHARACTER_REFERENCE",
                    resourceId: params.characterId as string,
                    resourceType: "character",
                    imageUrl: threeViewSaveRes.savedImageUrl,
                    thumbnailUrl: threeViewSaveRes.thumbnailUrl || null,
                    prompt: threeViewResult.prompt || null,
                    model: params.imageGenModel || null,
                    metadata: {
                        imageType: "three_view",
                        isMain: params.isMain || false,
                        improvementNote: params.improvementNote,
                        generatedFromFaceSheet: true
                    },
                    episodeId: params.task.episodeId,
                    seriesId: params.episode.seriesId || null,
                    batchId: batchId || null,
                    setActive: false,
                });
            } catch (e) {
                console.warn("Failed to save three-view artifact", e);
            }

            return threeViewSaveRes.savedImageUrl;
        }
    } catch (error) {
        console.error("[processCharacterRefTask] Failed to generate consistent three-view:", error);
    }
    return null;
}
