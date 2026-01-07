import prisma from "@/lib/db";
import { AsyncTaskStatus, AsyncTaskType, Panel } from "@prisma/client";
import { emitTaskUpdate } from "@/lib/socket";
import { generateShotSpecFromPanel } from "@/lib/story/motionPlanner";
import { getVideoAdapter, updateSpecStatus } from "@/lib/videoAdapters";
import { mixVideoForPanel } from "@/lib/video/mixing";
import { getVideoDuration } from "@/lib/video";
import { VideoShotSpec } from "@/types/shotSpec";
import { GenerationResult } from "@/lib/videoAdapters";
import { parseBatchMetadata, updateBatchProgress } from "./batchUtils";
import { getContinuationChainContext } from "@/lib/panels/chainCalculation";
import '@/lib/videoAdapters/localAdapter';
import '@/lib/videoAdapters/volcengineAdapter';
import '@/lib/videoAdapters/sora2Adapter';
import '@/lib/videoAdapters/gptproto';
import { claimAsyncTask } from "@/lib/taskHandlers/taskClaim";
import { DEFAULT_VIDEO_MODEL } from "@/lib/constants";

interface TaskResult {
    taskId: string;
    status: string;
    error?: string;
    updated?: boolean;
}

type TaskMetadata = {
    batchId?: string;
    model?: string;
    skipInference?: boolean;
    total?: number;
};

// Use parseBatchMetadata from batchUtils instead

/**
 * Check if a video generation task can be processed.
 * Returns false if the panel has transition effects but the next panel's image is not available.
 */
export async function canProcessVideoTask(panelId: string): Promise<boolean> {
    const panel = await prisma.panel.findUnique({
        where: { id: panelId },
        select: {
            transitionType: true,
            order: true,
            episodeId: true,
            endImageUrl: true
        }
    });

    if (!panel) return false;

    // If endImageUrl is already set, dependency is satisfied
    if (panel.endImageUrl) return true;

    // Check if transition effect requires the next panel's image
    const isTransitionEnabled = ['fade', 'dissolve', 'wipe'].includes(panel.transitionType || 'cut');
    if (!isTransitionEnabled) return true;

    // Check if next panel has an image
    const nextPanel = await prisma.panel.findFirst({
        where: {
            episodeId: panel.episodeId,
            order: panel.order + 1
        },
        select: { imageUrl: true }
    });

    // If there's no next panel (this is the last one), can proceed
    if (!nextPanel) return true;

    // If next panel has an image, can proceed
    return !!nextPanel.imageUrl;
}

interface ExtendedPanel extends Panel {
    visualEnrichment?: string;
}

function toPanelInput(panel: Panel, model: string, episodeConfig?: { enableModelAudio?: boolean }, allPanels?: Panel[]) {
    const soundSpec = panel.soundDesignSpec ? JSON.parse(panel.soundDesignSpec as string) : {};
    const enableModelAudio = soundSpec.enableModelAudio !== undefined
        ? soundSpec.enableModelAudio
        : (episodeConfig?.enableModelAudio ?? true);

    // Compute chain context if allPanels is provided
    const chainContext = allPanels && allPanels.length > 0
        ? getContinuationChainContext(panel, allPanels)
        : null;

    return {
        id: panel.id,
        action: panel.action || "",
        emotion: panel.emotion || "",
        cameraType: panel.cameraType || "",
        cameraMotion: panel.cameraMotion || "",
        imageUrl: panel.imageUrl || "",
        videoDuration: panel.targetVideoDuration || panel.videoDuration || 4,
        videoModel: model,
        endImageUrl: panel.endImageUrl || null,
        enableModelAudio,
        visualEnrichment: (panel as ExtendedPanel).visualEnrichment ? JSON.parse((panel as ExtendedPanel).visualEnrichment!) : null,
        chainContext,
    };
}


async function updatePanelForGeneration(
    episodeId: string,
    panel: Panel,
    model: string,
    shotSpec: VideoShotSpec,
    genResult: GenerationResult,
    isAsync: boolean
) {
    const prompt = shotSpec.inputs.positivePrompt;
    let videoUrl = genResult.assetUrl;
    let aiVideoUrl = genResult.assetUrl;

    if (!isAsync && genResult.assetUrl) {
        videoUrl = await mixVideoForPanel(episodeId, panel.id, genResult.assetUrl);
        aiVideoUrl = genResult.assetUrl;
    }

    // Extract actual duration from video file (only for local/synced videos)
    let actualDuration: number | null = null;
    if (!isAsync && (videoUrl || aiVideoUrl)) {
        // For sync generation, video is already downloaded and mixed
        const videoToProbe = videoUrl || aiVideoUrl;
        if (videoToProbe) {
            actualDuration = await getVideoDuration(videoToProbe);
            if (actualDuration) {
                console.log(`[updatePanelForGeneration] Extracted duration: ${actualDuration}s from ${videoToProbe}`);
            }
        }
    }
    // For async generation, duration will be extracted in handleVideoCompletion after download

    const updateData: Record<string, unknown> = {
        motionPrompt: prompt,
        negativePrompt: shotSpec.inputs.negativePrompt,
        shotSpecJson: JSON.stringify(updateSpecStatus(shotSpec, genResult)),
    };

    if (videoUrl) {
        updateData.videoUrl = videoUrl;
        updateData.videoModel = model;
    }

    if (aiVideoUrl) {
        updateData.aiVideoUrl = aiVideoUrl;
    }

    // Update videoDuration if we extracted it
    if (actualDuration !== null) {
        updateData.videoDuration = actualDuration;
    }

    await prisma.panel.update({
        where: { id: panel.id },
        data: updateData,
    });

    return { videoUrl, aiVideoUrl };
}

export async function handleQueuedVideoTask(task: {
    id: string;
    episodeId: string;
    panelId: string | null;
    metadata: string | null;
    status: string;
    updatedAt: Date;
}): Promise<TaskResult | null> {
    if (!task.panelId) {
        return { taskId: task.id, status: "skipped", error: "Missing panelId" };
    }
    if (task.status !== "PENDING" && task.status !== "RUNNING") return null;
    if (!(await claimAsyncTask(task))) return null;

    const batchMeta = parseBatchMetadata(task.metadata);
    const metadata: TaskMetadata = {
        batchId: batchMeta.batchId,
        total: batchMeta.total,
        // Parse additional fields if needed
        ...(() => {
            try {
                const parsed = JSON.parse(task.metadata || '{}') as TaskMetadata;
                return {
                    model: parsed.model,
                    skipInference: parsed.skipInference,
                };
            } catch {
                return {};
            }
        })()
    };
    const batchId = metadata.batchId;
    const selectedModel = metadata.model || DEFAULT_VIDEO_MODEL;
    const batchTotal = metadata.total || 0;

    if (task.status === "PENDING") {
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: AsyncTaskStatus.RUNNING, progress: 0 }
        }).catch(console.error);
    }

    emitTaskUpdate({
        episodeId: task.episodeId,
        taskId: task.id,
        panelId: task.panelId,
        status: AsyncTaskStatus.RUNNING,
        progress: 0,
    });

    try {
        const panel = await prisma.panel.findUnique({
            where: { id: task.panelId },
        });

        if (!panel) {
            throw new Error("Panel not found");
        }

        if (!panel.imageUrl) {
            throw new Error("Panel missing imageUrl");
        }

        const episode = await prisma.episode.findUnique({
            where: { id: panel.episodeId },
            select: {
                videoGenerationConfig: true,
                characters: {
                    include: {
                        referenceImages: true,
                        seriesCharacter: true
                    }
                }
            }
        });

        const episodeVideoConfig = episode?.videoGenerationConfig
            ? JSON.parse(episode.videoGenerationConfig as string)
            : null;

        // Fetch all panels for chain context computation
        const allPanels = await prisma.panel.findMany({
            where: { episodeId: panel.episodeId },
            orderBy: { order: 'asc' },
        });

        // Resolve character consistency reference
        let characterReferenceUrl: string | undefined;
        try {
            if (panel.characterConstraints) {
                const constraints = JSON.parse(panel.characterConstraints);
                const charId = constraints.characterReferenceId;
                if (charId && episode?.characters) {
                    const character = episode.characters.find(c => c.id === charId);
                    if (character) {
                        const bestImage = character.referenceImages?.find(img => img.isConfirmed && img.imageType === 'portrait')
                            || character.referenceImages?.find(img => img.isConfirmed)
                            || character.referenceImages?.[0];
                        characterReferenceUrl = bestImage?.imageUrl || character.seriesCharacter?.imageUrl || undefined;
                        if (characterReferenceUrl) {
                            console.log(`[VideoQueue] Resolved character reference for ${charId}: ${characterReferenceUrl}`);
                        }
                    }
                }
            }
        } catch (e) {
            console.warn("[VideoQueue] Failed to parse character constraints:", e);
        }

        const adapter = getVideoAdapter(selectedModel);
        const capabilities = adapter.getCapabilities(selectedModel);

        const panelInput = {
            ...toPanelInput(panel, selectedModel, episodeVideoConfig, allPanels),
            characterReferenceUrl,
        };
        const isTransitionEnabled = ['fade', 'dissolve', 'wipe'].includes(panel.transitionType || 'cut');

        const nextPanel = await prisma.panel.findFirst({
            where: {
                episodeId: panel.episodeId,
                order: panel.order + 1,
            },
            select: { imageUrl: true },
        });

        const endImageUrl = capabilities.supportsKeyframeConstraint
            ? (panelInput.endImageUrl || (isTransitionEnabled && nextPanel ? nextPanel.imageUrl : undefined))
            : undefined;

        const shotSpec = await generateShotSpecFromPanel(
            panelInput,
            {
                model: selectedModel,
                skipInference: metadata.skipInference,
                endImageUrl: endImageUrl || undefined,
            }
        );

        const duration = panelInput.videoDuration || 4;
        const maxDuration = capabilities.maxDuration;

        let chainMetadata = {};
        let currentSegmentShotSpec = shotSpec;

        if (duration > maxDuration && capabilities.supportsKeyframeConstraint) {
            const totalSegments = Math.ceil(duration / maxDuration);

            if (currentSegmentShotSpec.parameters) {
                currentSegmentShotSpec = {
                    ...shotSpec,
                    parameters: {
                        ...shotSpec.parameters,
                        duration: maxDuration,
                    }
                };
                if (currentSegmentShotSpec.inputs.endImage && totalSegments > 1) {
                    const newInputs = { ...currentSegmentShotSpec.inputs };
                    delete newInputs.endImage;
                    currentSegmentShotSpec.inputs = newInputs;
                }
            }

            chainMetadata = {
                isChain: true,
                totalSegments,
                currentSegment: 1,
                segmentDuration: maxDuration,
                targetDuration: duration,
                finalEndImageUrl: endImageUrl,
                segmentUrls: []
            };
        }

        // Record generation start time for timeout tracking
        const generationStartTime = Date.now();

        const genResult = await adapter.generate(currentSegmentShotSpec);

        if (!genResult.success) {
            console.error(`[VideoQueue] Video generation failed for task ${task.id}:`, genResult.error);
            throw new Error(genResult.error || "Video generation failed");
        }

        const { videoUrl } = await updatePanelForGeneration(
            task.episodeId,
            panel,
            selectedModel,
            currentSegmentShotSpec,
            genResult,
            capabilities.asyncGeneration
        );

        if (capabilities.asyncGeneration && genResult.taskId) {
            await prisma.asyncTask.update({
                where: { id: task.id },
                data: {
                    status: AsyncTaskStatus.RUNNING,
                    externalId: genResult.taskId,
                    model: selectedModel,
                    metadata: JSON.stringify({
                        batchId,
                        prompt: currentSegmentShotSpec.inputs.positivePrompt?.substring(0, 200),
                        chain: chainMetadata,
                        total: batchTotal,
                        createdAt: generationStartTime, // Track when task was created for timeout
                    }),
                },
            });
        } else {
            await prisma.asyncTask.update({
                where: { id: task.id },
                data: {
                    status: AsyncTaskStatus.SUCCEEDED,
                    progress: 100,
                    resultUrl: videoUrl || undefined,
                    model: selectedModel,
                    metadata: JSON.stringify({
                        batchId,
                        prompt: currentSegmentShotSpec.inputs.positivePrompt?.substring(0, 200),
                        duration: genResult.metadata?.duration,
                        aiVideoUrl: genResult.assetUrl,
                        total: batchTotal,
                    }),
                },
            });
        }

        emitTaskUpdate({
            episodeId: task.episodeId,
            taskId: task.id,
            panelId: task.panelId,
            status: capabilities.asyncGeneration ? AsyncTaskStatus.RUNNING : AsyncTaskStatus.SUCCEEDED,
            progress: capabilities.asyncGeneration ? 0 : 100,
            resultUrl: videoUrl || undefined,
        });

        if (!capabilities.asyncGeneration && batchId && batchTotal > 0) {
            await updateBatchProgress(
                task.episodeId,
                batchId,
                AsyncTaskType.VIDEO_GENERATION,
                batchTotal,
                "video"
            );
        }

        return { taskId: task.id, status: capabilities.asyncGeneration ? "RUNNING" : "SUCCEEDED", updated: true };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Unknown error";

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: AsyncTaskStatus.FAILED,
                progress: 100,
                error: errorMessage,
            }
        }).catch(console.error);

        emitTaskUpdate({
            episodeId: task.episodeId,
            taskId: task.id,
            panelId: task.panelId,
            status: AsyncTaskStatus.FAILED,
            progress: 100,
            error: errorMessage,
        });

        if (batchId && batchTotal > 0) {
            await updateBatchProgress(
                task.episodeId,
                batchId,
                AsyncTaskType.VIDEO_GENERATION,
                batchTotal,
                "video"
            );
        }

        return { taskId: task.id, status: "FAILED", error: errorMessage, updated: true };
    }
}
