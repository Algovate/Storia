import prisma from "@/lib/infra/db";
import { AsyncTask } from "@prisma/client";
import { generateEndFrameImage } from "@/lib/ai/imageGenerator";
import { saveImageToFile } from "@/lib/image/operations";
import { loadImageAsBase64 } from "@/lib/panels/generation";
import { createKeyframeId, normalizePanelKeyframes, parsePanelKeyframes, serializePanelKeyframes } from "@/lib/panels/keyframes";
import { getStyleContext } from "@/lib/style/composer";
import { redactMetadataPrompt } from "@/lib/ai/generationSanitizer";

interface EndFrameTaskMetadata {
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
    [key: string]: unknown;
}

export async function processEndFrameTask(task: AsyncTask, metadata: Record<string, unknown>) {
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
    } = metadata as unknown as EndFrameTaskMetadata;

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
        { timeRatio: ratio, timeSec },
        task.episodeId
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
        const { emitPanelUpdate, emitTaskComplete } = await import("@/lib/ws");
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
