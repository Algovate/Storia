import prisma from "@/lib/db";
import { AsyncTaskStatus, AsyncTaskType, Panel } from "@prisma/client";
import { emitBatchProgress, emitTaskComplete, emitTaskUpdate } from "@/lib/socket";
import { generateShotSpecFromPanel } from "@/lib/motionPlanner";
import { getVideoAdapter, updateSpecStatus } from "@/lib/videoAdapters";
import { mixVideoForPanel } from "@/lib/videoMixing";
import { VideoShotSpec } from "@/types/shotSpec";
import { GenerationResult } from "@/lib/videoAdapters";
import '@/lib/videoAdapters/localAdapter';
import '@/lib/videoAdapters/volcengineAdapter';

interface TaskResult {
    taskId: string;
    status: string;
    error?: string;
    updated?: boolean;
}

type TaskMetadata = {
    parentTaskId?: string;
    model?: string;
    skipInference?: boolean;
};

function parseTaskMetadata(metadata?: string | null): TaskMetadata {
    if (!metadata) return {};
    try {
        return JSON.parse(metadata) as TaskMetadata;
    } catch {
        return {};
    }
}

function toPanelInput(panel: Panel, model: string, projectConfig?: any) {
    const soundSpec = panel.soundDesignSpec ? JSON.parse(panel.soundDesignSpec as string) : {};
    const enableModelAudio = soundSpec.enableModelAudio !== undefined
        ? soundSpec.enableModelAudio
        : (projectConfig?.enableModelAudio ?? false);

    return {
        id: panel.id,
        action: panel.action || "",
        emotion: panel.emotion || "",
        cameraType: panel.cameraType || "",
        cameraMotion: panel.cameraMotion || "",
        imageUrl: panel.imageUrl || "",
        videoDuration: panel.videoDuration || 4,
        videoModel: model,
        endImageUrl: panel.endImageUrl || null,
        enableModelAudio,
    };
}

async function updateBatchProgress(projectId: string, parentTaskId: string): Promise<void> {
    const children = await prisma.asyncTask.findMany({
        where: {
            type: AsyncTaskType.VIDEO_GENERATION,
            metadata: { contains: `"parentTaskId":"${parentTaskId}"` },
            panelId: { not: null },
        },
        select: { status: true },
    });

    const total = children.length;
    const completed = children.filter(t => t.status === AsyncTaskStatus.SUCCEEDED || t.status === AsyncTaskStatus.FAILED).length;
    const failed = children.filter(t => t.status === AsyncTaskStatus.FAILED).length;

    const progress = total === 0 ? 100 : Math.round((completed / total) * 100);
    const status = completed === total
        ? (failed > 0 ? AsyncTaskStatus.FAILED : AsyncTaskStatus.SUCCEEDED)
        : AsyncTaskStatus.RUNNING;

    await prisma.asyncTask.update({
        where: { id: parentTaskId },
        data: {
            status,
            progress: completed === total ? 100 : Math.min(progress, 99),
            error: failed > 0 ? `Failed ${failed}/${total}` : undefined,
        }
    }).catch(console.error);

    emitTaskUpdate({
        projectId,
        taskId: parentTaskId,
        status,
        progress: completed === total ? 100 : Math.min(progress, 99),
        error: failed > 0 ? `Failed ${failed}/${total}` : undefined,
    });

    emitBatchProgress({
        projectId,
        current: completed,
        total,
        type: "video",
    });

    if (completed === total) {
        emitTaskComplete({
            projectId,
            taskId: parentTaskId,
            status,
            progress: 100,
            error: failed > 0 ? `Failed ${failed}/${total}` : undefined,
        });
    }
}

async function updatePanelForGeneration(
    projectId: string,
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
        videoUrl = await mixVideoForPanel(projectId, panel.id, genResult.assetUrl);
        aiVideoUrl = genResult.assetUrl;
    }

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

    await prisma.panel.update({
        where: { id: panel.id },
        data: updateData,
    });

    return { videoUrl, aiVideoUrl };
}

export async function handleQueuedVideoTask(task: {
    id: string;
    projectId: string;
    panelId: string | null;
    metadata: string | null;
}): Promise<TaskResult> {
    if (!task.panelId) {
        return { taskId: task.id, status: "skipped", error: "Missing panelId" };
    }

    const metadata = parseTaskMetadata(task.metadata);
    const parentTaskId = metadata.parentTaskId;
    const selectedModel = metadata.model || "local-ffmpeg";

    await prisma.asyncTask.update({
        where: { id: task.id },
        data: { status: AsyncTaskStatus.RUNNING, progress: 0 }
    }).catch(console.error);

    emitTaskUpdate({
        projectId: task.projectId,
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

        const project = await prisma.project.findUnique({
            where: { id: panel.projectId },
            select: { videoGenerationConfig: true }
        });

        const projectVideoConfig = project?.videoGenerationConfig
            ? JSON.parse(project.videoGenerationConfig as string)
            : null;

        const adapter = getVideoAdapter(selectedModel);
        const capabilities = adapter.getCapabilities();

        const panelInput = toPanelInput(panel, selectedModel, projectVideoConfig);
        const isTransitionEnabled = ['fade', 'dissolve', 'wipe'].includes(panel.transitionType || 'cut');

        const nextPanel = await prisma.panel.findFirst({
            where: {
                projectId: panel.projectId,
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

        const genResult = await adapter.generate(currentSegmentShotSpec);

        if (!genResult.success) {
            throw new Error(genResult.error || "Video generation failed");
        }

        const { videoUrl } = await updatePanelForGeneration(
            task.projectId,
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
                        parentTaskId,
                        prompt: currentSegmentShotSpec.inputs.positivePrompt?.substring(0, 200),
                        chain: chainMetadata,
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
                        parentTaskId,
                        prompt: currentSegmentShotSpec.inputs.positivePrompt?.substring(0, 200),
                        duration: genResult.metadata?.duration,
                        aiVideoUrl: genResult.assetUrl,
                    }),
                },
            });
        }

        emitTaskUpdate({
            projectId: task.projectId,
            taskId: task.id,
            panelId: task.panelId,
            status: capabilities.asyncGeneration ? AsyncTaskStatus.RUNNING : AsyncTaskStatus.SUCCEEDED,
            progress: capabilities.asyncGeneration ? 0 : 100,
            resultUrl: videoUrl || undefined,
        });

        if (!capabilities.asyncGeneration && parentTaskId) {
            await updateBatchProgress(task.projectId, parentTaskId);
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
            projectId: task.projectId,
            taskId: task.id,
            panelId: task.panelId,
            status: AsyncTaskStatus.FAILED,
            progress: 100,
            error: errorMessage,
        });

        if (parentTaskId) {
            await updateBatchProgress(task.projectId, parentTaskId);
        }

        return { taskId: task.id, status: "FAILED", error: errorMessage, updated: true };
    }
}
