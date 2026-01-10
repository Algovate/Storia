
import prisma from "@/lib/db";
import { AsyncTask } from "@prisma/client";
import { generateSceneImage, generateEndFrameImage } from "@/lib/ai/imageGenerator";
import { saveImageToFile, generateThumbnail } from "@/lib/image/operations";
import { loadImageAsBase64 } from "@/lib/panels/generation";
import { createKeyframeId, normalizePanelKeyframes, parsePanelKeyframes, serializePanelKeyframes } from "@/lib/panels/keyframes";
import { claimAsyncTask } from "@/lib/taskHandlers/taskClaim";
import { getStyleContext } from "@/lib/style/composer";
import { redactMetadataPrompt } from "@/lib/ai/generationSanitizer";

/**
 * Handle execution of queued image generation tasks
 */
interface ImageTaskMetadata {
    subType?: 'END_FRAME' | 'CHARACTER_REF' | 'SCENE_GENERATION';
    [key: string]: unknown;
}

/**
 * Handle execution of queued image generation tasks
 */
export async function handleQueuedImageTask(task: AsyncTask) {
    if (task.status !== "PENDING" && task.status !== "RUNNING") return null;
    if (!(await claimAsyncTask(task))) return null;

    // Mark as running if not already
    if (task.status === "PENDING") {
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: "RUNNING", progress: 0 },
        });
    }

    try {
        // Parse metadata to get params
        const metadata = (task.metadata ? JSON.parse(task.metadata as string) : {}) as ImageTaskMetadata;
        const { subType } = metadata;

        console.time(`image-task-${task.id}`);

        let result;

        // Dispatch based on subType
        if (subType === "END_FRAME") {
            result = await processEndFrameTask(task, metadata);
        } else if (subType === "CHARACTER_REF") {
            result = await processCharacterRefTask(task, metadata);
        } else {
            // Default: Scene Generation
            result = await processSceneGenerationTask(task, metadata);
        }

        console.timeEnd(`image-task-${task.id}`);
        return result;

    } catch (error) {
        console.error(`Image task ${task.id} failed:`, error);
        console.timeEnd(`image-task-${task.id}`); // Ensure timer ends on error

        const errorMessage = error instanceof Error ? error.message : "Image generation failed";

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: "FAILED",
                error: errorMessage,
            },
        });

        try {
            const { emitTaskComplete } = await import("@/lib/socket");
            emitTaskComplete({
                taskId: task.id,
                episodeId: task.episodeId,
                panelId: task.panelId,
                status: "FAILED",
                error: errorMessage,
            });
        } catch {
            // Ignore socket errors
        }

        return { taskId: task.id, status: "FAILED", error: errorMessage, updated: true };
    }
}

async function processEndFrameTask(task: AsyncTask, metadata: ImageTaskMetadata) {
    const {
        panelId,
        startFrameUrl,
        action,
        cameraMotion,
        characterDescription,
        aspectRatio,
        imageGenModel,
        // New enhanced parameters
        enrichment,
        duration,
        keyframeId,
        timeRatio,
        timeSec
    } = metadata as unknown as {
        panelId: string;
        startFrameUrl: string;
        action?: string;
        cameraMotion?: string;
        characterDescription?: string;
        aspectRatio?: string;
        imageGenModel?: string;
        keyframeId?: string;
        timeRatio?: number;
        timeSec?: number;
        enrichment?: {
            reasoning?: string;
            staging?: {
                foreground?: string;
                midground?: string;
                background?: string;
            };
            lighting?: {
                time?: string;
                tone?: string;
                key?: string;
                fill?: string;
                rim?: string;
            };
            actionSemantic?: {
                intensity: string;
                category: string;
                phase: string;
            };
        };
        duration?: number;
    };

    if (!panelId || !startFrameUrl) {
        throw new Error("Missing params for End Frame generation");
    }

    const episode = await prisma.episode.findUnique({
        where: { id: task.episodeId || "" },
        include: {
            series: {
                select: {
                    colorPalette: true,
                    lightingStyle: true,
                    textureStyle: true,
                    globalNegativePrompt: true,
                },
            },
        },
    });
    if (!episode) {
        throw new Error("Episode not found for End Frame generation");
    }

    // Verify panel exists
    const panel = await prisma.panel.findUnique({ where: { id: panelId } });
    if (!panel) {
        console.warn(`Panel ${panelId} not found, aborting End Frame task`);
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: "FAILED", error: "Panel not found (deleted)" },
        });
        return { taskId: task.id, status: "FAILED", error: "Panel not found", updated: true };
    }

    // Load Start Frame
    const startFrameData = await loadImageAsBase64(startFrameUrl as string);
    if (!startFrameData) throw new Error("Failed to load start frame");

    // Generate with enhanced parameters
    const rawRatio = typeof timeRatio === "number" ? timeRatio : 1;
    const ratio = Math.min(1, Math.max(0, rawRatio));
    const result = await generateEndFrameImage(
        startFrameData,
        action || "",
        cameraMotion || null,
        characterDescription || "",
        getStyleContext({
            representationType: episode.representationType,
            stylePreset: episode.stylePreset,
            styleDetail: episode.styleDetail
        }),
        aspectRatio,
        imageGenModel,
        enrichment,
        duration,
        { timeRatio: ratio, timeSec }
    );

    // Save
    const filename = `end_frame_${panelId}_${Date.now()}.png`;
    const imageUrl = await saveImageToFile(result.imageData, filename);

    // Update Panel
    const existingKeyframes = parsePanelKeyframes(panel.keyframes);
    const nextKeyframeId = keyframeId || createKeyframeId();
    const nextKeyframes = [...existingKeyframes];
    const existingIndex = keyframeId
        ? nextKeyframes.findIndex(frame => frame.id === keyframeId)
        : nextKeyframes.findIndex(frame => Math.abs(frame.timeRatio - ratio) < 0.001);
    const nextFrame = {
        id: nextKeyframeId,
        timeRatio: ratio,
        timeSec,
        imageUrl,
    };
    if (existingIndex >= 0) {
        nextKeyframes[existingIndex] = { ...nextKeyframes[existingIndex], ...nextFrame };
    } else {
        nextKeyframes.push(nextFrame);
    }
    const normalizedKeyframes = normalizePanelKeyframes(nextKeyframes, duration);
    const keyframesJson = serializePanelKeyframes(normalizedKeyframes);
    const updateData: Record<string, unknown> = {
        keyframes: keyframesJson,
    };

    await prisma.panel.update({
        where: { id: panelId },
        data: updateData
    });

    // Update Task
    const endFrameMetadata = redactMetadataPrompt(metadata);
    await prisma.asyncTask.update({
        where: { id: task.id },
        data: {
            status: "SUCCEEDED",
            progress: 100,
            resultUrl: imageUrl,
            metadata: JSON.stringify(endFrameMetadata),
        },
    });

    // Emit Socket Event
    try {
        const { emitPanelUpdate, emitTaskComplete } = await import("@/lib/socket");
        emitPanelUpdate({
            episodeId: task.episodeId,
            panelId: panelId,
            status: "APPROVED", // Or just update data
            keyframes: normalizedKeyframes,
        });
        emitTaskComplete({
            taskId: task.id,
            episodeId: task.episodeId,
            panelId: panelId,
            status: "SUCCEEDED",
            progress: 100,
            resultUrl: imageUrl,
            metadata: endFrameMetadata,
        });
    } catch { /* ignore */ }

    return { taskId: task.id, status: "SUCCEEDED", updated: true, resultUrl: imageUrl };
}

async function processCharacterRefTask(task: AsyncTask, metadata: ImageTaskMetadata) {
    const { characterId, characterName, appearance, clothing, colors, improvementNote, styleReferenceImageUrl, isMain, hasExistingRef, imageGenModel, imageEditModel } = metadata as unknown as {
        characterId: string;
        characterName: string;
        appearance: string;
        clothing: string;
        colors: string;
        improvementNote?: string;
        styleReferenceImageUrl?: string;
        isMain?: boolean;
        hasExistingRef?: boolean;
        imageGenModel?: string;
        imageEditModel?: string;
    };

    if (!characterId) {
        throw new Error("Missing characterId for Character Reference generation");
    }

    const episode = await prisma.episode.findUnique({
        where: { id: task.episodeId || "" },
        include: {
            series: {
                select: {
                    colorPalette: true,
                    lightingStyle: true,
                    textureStyle: true,
                    globalNegativePrompt: true,
                    imageGenModel: true,
                    imageEditModel: true,
                },
            },
        },
    });
    if (!episode) {
        throw new Error("Episode not found for Character Reference generation");
    }

    // Verify character exists
    const character = await prisma.character.findUnique({ where: { id: characterId as string } });
    if (!character) {
        console.warn(`Character ${characterId} not found, aborting Ref Image task`);
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: "FAILED", error: "Character not found (deleted)" },
        });
        return { taskId: task.id, status: "FAILED", error: "Character not found", updated: true };
    }

    // Load style reference if available
    let styleReferenceImageData: string | undefined;
    if (styleReferenceImageUrl) {
        const { loadPublicImageAsBase64 } = await import("@/lib/image/operations");
        styleReferenceImageData = await loadPublicImageAsBase64(styleReferenceImageUrl as string);
    }

    // Smart routing: use image edit model if improvement note provided and has existing image
    let result;
    if (improvementNote && hasExistingRef) {
        console.log(`[processCharacterRefTask] Using image EDIT model for improvement: "${improvementNote}"`);

        // Load the current (latest) reference image
        const currentImage = await prisma.referenceImage.findFirst({
            where: { characterId: characterId as string },
            orderBy: { createdAt: "desc" }
        });

        if (!currentImage?.imageUrl) {
            throw new Error("Cannot edit: no existing reference image found despite hasExistingRef=true");
        }

        const { loadPublicImageAsBase64 } = await import("@/lib/image/operations");
        const currentImageData = await loadPublicImageAsBase64(currentImage.imageUrl!) as string;

        const { editReferenceImage } = await import("@/lib/ai/imageGenerator");
        result = await editReferenceImage(
            currentImageData,
            improvementNote!, // Safe: checked in if condition
            getStyleContext({
                representationType: episode.representationType,
                stylePreset: episode.stylePreset,
                styleDetail: episode.styleDetail
            }),
            imageEditModel || episode.imageEditModel || episode.series?.imageEditModel || undefined
        );
    } else {
        console.log(`[processCharacterRefTask] Using standard image GENERATION model`);

        // Standard generation flow
        const { generateReferenceImage } = await import("@/lib/ai/imageGenerator");
        result = await generateReferenceImage(
            characterName,
            appearance,
            clothing,
            colors,
            getStyleContext({
                representationType: episode.representationType,
                stylePreset: episode.stylePreset,
                styleDetail: episode.styleDetail
            }),
            styleReferenceImageData,
            imageGenModel,
            improvementNote // Still pass it for text-based hint if no existing image
        );
    }

    // Save image
    const filename = `ref_${characterId}_${Date.now()}.png`;
    const savedImageUrl = await saveImageToFile(result.imageData, filename);

    // Generate thumbnail
    let thumbnailUrl: string | null = null;
    try {
        thumbnailUrl = await generateThumbnail(result.imageData, filename);
    } catch (e) {
        console.error("Thumbnail generation failed:", e);
    }

    // Create or update reference image
    // Create new reference image
    const imageType = (metadata as any).imageType || "sheet";
    await prisma.referenceImage.create({
        data: {
            characterId: characterId as string,
            imageUrl: savedImageUrl,
            ...(thumbnailUrl && { thumbnailUrl }),
            isConfirmed: false,
            imageType
        },
    });

    // Clear panels if regenerating main character
    if (hasExistingRef && isMain) {
        await prisma.panel.updateMany({
            where: { episodeId: task.episodeId, imageUrl: { not: null } },
            data: { imageUrl: null, imageData: null, status: "PENDING" },
        });
    }

    // Update Task
    const characterMetadata = redactMetadataPrompt(metadata);
    await prisma.asyncTask.update({
        where: { id: task.id },
        data: {
            status: "SUCCEEDED",
            progress: 100,
            resultUrl: savedImageUrl,
            metadata: JSON.stringify(characterMetadata),
        },
    });

    // Emit Socket Event
    try {
        const { emitTaskComplete } = await import("@/lib/socket");
        emitTaskComplete({
            taskId: task.id,
            episodeId: task.episodeId,
            panelId: null,
            status: "SUCCEEDED",
            resultUrl: savedImageUrl,
        });
    } catch { /* ignore */ }

    return { taskId: task.id, status: "SUCCEEDED", updated: true, resultUrl: savedImageUrl };
}

async function processSceneGenerationTask(task: AsyncTask, metadata: ImageTaskMetadata) {
    const { sceneId, description, setting, mood, imageGenModel, aspectRatio } = metadata as unknown as {
        sceneId: string;
        description: string;
        setting?: string;
        mood?: string;
        imageGenModel?: string;
        aspectRatio?: string;
    };

    if (!sceneId) {
        throw new Error("Missing sceneId in task metadata");
    }

    const episode = await prisma.episode.findUnique({
        where: { id: task.episodeId || "" },
        include: {
            series: {
                select: {
                    colorPalette: true,
                    lightingStyle: true,
                    textureStyle: true,
                    globalNegativePrompt: true,
                },
            },
        },
    });
    if (!episode) {
        throw new Error("Episode not found for Scene generation");
    }

    // 1. Generate Image
    // Check for CANCELLATION before generation
    const preGenCheck = await prisma.asyncTask.findUnique({ where: { id: task.id }, select: { status: true } });
    if ((preGenCheck?.status as string) === "CANCELLED") return { taskId: task.id, status: "CANCELLED", updated: true };

    const result = await generateSceneImage(
        description,
        setting,
        mood,
        getStyleContext({
            representationType: episode.representationType,
            stylePreset: episode.stylePreset,
            styleDetail: episode.styleDetail
        }),
        imageGenModel,
        aspectRatio
    );

    // 2. Save File
    const filename = `scene_ref_${sceneId}_${Date.now()}.png`;
    const saveFilePromise = saveImageToFile(result.imageData, filename);
    const thumbnailPromise = generateThumbnail(result.imageData, filename)
        .catch((e: unknown) => {
            console.error("Thumbnail generation failed:", e);
            return null;
        });

    const [savedImageUrl, generatedThumbnailUrl] = await Promise.all([
        saveFilePromise,
        thumbnailPromise
    ]);

    // 3. Update Scene
    // Verify scene exists first
    const scene = await prisma.scene.findUnique({
        where: { id: sceneId },
        include: { referenceImage: true }
    });

    if (!scene) {
        console.warn(`Scene ${sceneId} not found, aborting Scene Ref task`);
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: "FAILED", error: "Scene not found (deleted)" },
        });
        return { taskId: task.id, status: "FAILED", error: "Scene not found", updated: true };
    }

    // Upsert reference image
    await prisma.sceneReferenceImage.upsert({
        where: { sceneId: sceneId as string },
        update: {
            imageUrl: savedImageUrl,
            ...(generatedThumbnailUrl && { thumbnailUrl: generatedThumbnailUrl }),
            isConfirmed: false
        },
        create: {
            sceneId: sceneId as string,
            imageUrl: savedImageUrl,
            ...(generatedThumbnailUrl && { thumbnailUrl: generatedThumbnailUrl }),
            isConfirmed: false
        },
    });

    // Check for CANCELLATION
    const currentTask = await prisma.asyncTask.findUnique({
        where: { id: task.id },
        select: { status: true }
    });

    if (currentTask?.status === "CANCELLED") {
        return { taskId: task.id, status: "CANCELLED", updated: true, resultUrl: savedImageUrl };
    }

    // 4. Update Task Status
    const sceneMetadata = redactMetadataPrompt(metadata);
    await prisma.asyncTask.update({
        where: { id: task.id },
        data: {
            status: "SUCCEEDED",
            progress: 100,
            resultUrl: savedImageUrl,
            metadata: JSON.stringify(sceneMetadata),
        },
    });

    // 5. Emit Socket Event (Optional but good practice)
    try {
        const { emitTaskComplete } = await import("@/lib/socket");
        emitTaskComplete({
            taskId: task.id,
            episodeId: task.episodeId,
            panelId: null, // Scene ref task doesn't have panelId usually
            status: "SUCCEEDED",
            resultUrl: savedImageUrl,
        });
    } catch {
        // Ignore socket errors
    }

    return { taskId: task.id, status: "SUCCEEDED", updated: true };
}
