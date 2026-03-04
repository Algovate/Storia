import prisma from "@/lib/infra/db";
import type { SeriesTaskResult } from "@/lib/tasks/types";
import type { SeriesAsyncTask } from "@prisma/client";
import {
    loadStyleReferenceImages,
    normalizeImageGenerationModel,
    toStyleReferenceImagesJson,
} from "./utils";
import { getStyleContext } from "@/lib/style/composer";
import type { RepresentationType } from "@/lib/style/profiles";

interface SeriesCharacterRefTaskMetadata {
    subType?: "SERIES_CHARACTER_REF";
    seriesId: string;
    characterId: string;
    characterName: string;
    appearance: string;
    clothing: string;
    colors: string;
    improvementNote?: string;
    imageGenModel?: string;
    styleReferenceImageUrls?: string[];
    formId?: string;
    [key: string]: unknown;
}

async function isSeriesTaskCancelled(taskId: string): Promise<boolean> {
    const task = await prisma.seriesAsyncTask.findUnique({
        where: { id: taskId },
        select: { status: true },
    });
    return task?.status === "CANCELLED";
}

function cancelledSeriesTaskResult(taskId: string): SeriesTaskResult {
    return { taskId, status: "CANCELLED", updated: false };
}

export async function processSeriesCharacterRefTask(
    task: SeriesAsyncTask,
    metadata: Record<string, unknown>
): Promise<SeriesTaskResult> {
    const {
        seriesId,
        characterId,
        characterName,
        appearance,
        clothing,
        colors,
        improvementNote,
        imageGenModel,
        styleReferenceImageUrls,
        formId,
    } = metadata as SeriesCharacterRefTaskMetadata;

    if (!seriesId || !characterId) {
        throw new Error("Missing seriesId or characterId for series character reference generation");
    }

    const series = await prisma.series.findUnique({
        where: { id: seriesId },
        select: {
            id: true,
            styleReferenceImages: true,
            imageGenModel: true,
            colorPalette: true,
            lightingStyle: true,
            textureStyle: true,
            globalNegativePrompt: true,
            styleLocks: true,
            stylePreset: true,
            styleDetail: true,
            cinematicStyle: true,
            toneGuideline: true,
            representationType: true,
        },
    });

    if (!series) {
        throw new Error(`Series ${seriesId} not found`);
    }

    const seriesCharacter = await prisma.seriesCharacter.findFirst({
        where: { id: characterId, seriesId },
        select: { id: true, personality: true, defaultFormId: true },
    });
    if (!seriesCharacter) {
        throw new Error(`Series character ${characterId} not found`);
    }

    if (await isSeriesTaskCancelled(task.id)) {
        return cancelledSeriesTaskResult(task.id);
    }

    const seriesStyleReferenceImages = toStyleReferenceImagesJson(series.styleReferenceImages);
    const effectiveImageModel = normalizeImageGenerationModel(
        imageGenModel || series.imageGenModel || undefined,
        "processSeriesCharacterRefTask",
        seriesId
    );

    const styleReferenceImageDataArray = await loadStyleReferenceImages(
        null,
        seriesStyleReferenceImages,
        styleReferenceImageUrls,
        undefined,
        "processSeriesCharacterRefTask"
    );

    const processedStyleReferenceImages = styleReferenceImageDataArray.map((img) =>
        img.startsWith("data:") ? img : `data:image/png;base64,${img}`
    );

    const styleContext = getStyleContext({
        series,
        representationType: series.representationType as RepresentationType,
    });

    const { generateReferenceImage } = await import("@/lib/ai/imageGenerator");
    const { saveImageToFile } = await import("@/lib/image/operations");

    // Step 1: face sheet
    const faceResult = await generateReferenceImage(
        characterName,
        appearance,
        clothing,
        colors,
        styleContext,
        processedStyleReferenceImages.length > 0 ? processedStyleReferenceImages : undefined,
        effectiveImageModel || undefined,
        improvementNote,
        undefined,
        {
            outputInstruction:
                "Create a detailed face close-up character reference sheet. Focus on facial features and expression. Front view portrait. High quality.",
        }
    );

    if (!faceResult.imageData) {
        throw new Error("Face sheet generation failed");
    }

    const faceFilename = `series_${seriesId}_char_${characterId}_face_${Date.now()}.png`;
    const faceImageUrl = await saveImageToFile(faceResult.imageData, faceFilename, "public/images/characters");

    if (await isSeriesTaskCancelled(task.id)) {
        return cancelledSeriesTaskResult(task.id);
    }

    // Step 2: three-view sheet based on face sheet
    const faceRefImage = `data:image/png;base64,${faceResult.imageData}`;
    const threeViewResult = await generateReferenceImage(
        characterName,
        appearance,
        clothing,
        colors,
        styleContext,
        [faceRefImage],
        effectiveImageModel || undefined,
        improvementNote,
        undefined,
        {
            referenceType: "character",
            outputInstruction:
                "Create a professional character design sheet including three views: Front view, Side view, and Back view. Full body character reference. Maintain character consistency with the reference image.",
        }
    );

    if (!threeViewResult.imageData) {
        throw new Error("Three-view generation failed");
    }

    const threeViewFilename = `series_${seriesId}_char_${characterId}_3view_${Date.now()}.png`;
    const threeViewImageUrl = await saveImageToFile(
        threeViewResult.imageData,
        threeViewFilename,
        "public/images/characters"
    );

    let targetFormId = formId;
    if (targetFormId) {
        const form = await prisma.seriesCharacterForm.findFirst({
            where: { id: targetFormId, characterId },
            select: { id: true },
        });
        if (!form) {
            targetFormId = undefined;
        }
    }

    if (!targetFormId) {
        const existingDefault = await prisma.seriesCharacterForm.findFirst({
            where: { characterId, id: seriesCharacter.defaultFormId || undefined },
            select: { id: true },
        });
        if (existingDefault) {
            targetFormId = existingDefault.id;
        }
    }

    if (!targetFormId) {
        const firstForm = await prisma.seriesCharacterForm.findFirst({
            where: { characterId },
            orderBy: [{ isDefault: "desc" }, { order: "asc" }, { createdAt: "asc" }],
            select: { id: true },
        });
        if (firstForm) {
            targetFormId = firstForm.id;
        }
    }

    if (targetFormId) {
        await prisma.seriesCharacterForm.update({
            where: { id: targetFormId },
            data: {
                faceSheetImageUrl: faceImageUrl,
                threeViewImageUrl: threeViewImageUrl,
                appearance,
                clothing,
                colors,
            },
        });
    } else {
        const createdForm = await prisma.seriesCharacterForm.create({
            data: {
                characterId,
                name: "默认形态",
                description: "默认外观",
                appearance,
                clothing,
                colors,
                personality: seriesCharacter.personality ?? null,
                isDefault: true,
                order: 0,
                faceSheetImageUrl: faceImageUrl,
                threeViewImageUrl: threeViewImageUrl,
            },
            select: { id: true },
        });
        targetFormId = createdForm.id;
    }

    await prisma.$transaction([
        prisma.seriesCharacter.update({
            where: { id: characterId },
            data: { defaultFormId: targetFormId },
        }),
        prisma.seriesCharacterForm.updateMany({
            where: { characterId },
            data: { isDefault: false },
        }),
        prisma.seriesCharacterForm.update({
            where: { id: targetFormId },
            data: { isDefault: true },
        }),
    ]);

    await prisma.seriesAsyncTask.update({
        where: { id: task.id },
        data: {
            status: "SUCCEEDED",
            progress: 100,
            resultUrl: threeViewImageUrl,
            metadata: JSON.stringify(metadata),
        },
    });
    return { taskId: task.id, status: "SUCCEEDED", updated: true, resultUrl: threeViewImageUrl };
}
