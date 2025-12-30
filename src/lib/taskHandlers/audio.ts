import prisma from "@/lib/db";
import { AsyncTaskType, AsyncTaskStatus } from "@prisma/client";
import { generatePanelSpeech } from "@/lib/audioGeneration";
import { generateFromSoundDesignSpec } from "@/lib/sunoSoundDesignGenerator";
import { emitBatchProgress, emitTaskComplete, emitTaskUpdate } from "@/lib/socket";

interface TaskResult {
    taskId: string;
    status: string;
    error?: string;
    updated?: boolean;
}

function parseTaskMetadata(metadata?: string | null): { skipExisting?: boolean } {
    if (!metadata) return {};
    try {
        return JSON.parse(metadata) as { skipExisting?: boolean };
    } catch {
        return {};
    }
}

async function updateBatchProgress(projectId: string, parentTaskId: string): Promise<void> {
    const children = await prisma.asyncTask.findMany({
        where: {
            externalId: parentTaskId,
            type: AsyncTaskType.AUDIO_GENERATION,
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
        type: "audio",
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

export async function handleAudioTaskExecution(task: {
    id: string;
    projectId: string;
    panelId: string | null;
    metadata: string | null;
    externalId: string | null;
}): Promise<TaskResult> {
    if (!task.panelId) {
        return { taskId: task.id, status: "skipped", error: "Missing panelId" };
    }

    const metadata = parseTaskMetadata(task.metadata);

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

    let audioUrl: string | null = null;

    try {
        const panel = await prisma.panel.findUnique({
            where: { id: task.panelId },
            include: {
                scene: true,
                project: {
                    include: {
                        characters: { include: { referenceImage: true } }
                    }
                }
            }
        });

        if (!panel) {
            throw new Error("Panel not found");
        }

        const hasSpeechContent = !!(panel.dialogue || panel.narration);
        const shouldGenerateSpeech = hasSpeechContent && (!metadata.skipExisting || !panel.audioUrl);

        if (shouldGenerateSpeech) {
            const speechResult = await generatePanelSpeech(panel, {});
            audioUrl = speechResult.audioUrl;
        } else {
            audioUrl = panel.audioUrl;
        }

        const apiKey = process.env.SUNO_API_KEY;
        if (apiKey) {
            try {
                const sfxResult = await generateFromSoundDesignSpec(
                    panel,
                    panel.soundDesignSpec,
                    apiKey
                );

                if (sfxResult.bgmCount > 0 || sfxResult.sfxCount > 0) {
                    console.log(`[BatchAudio] Created ${sfxResult.sfxCount} SFX and ${sfxResult.bgmCount} BGM tasks for panel ${panel.id}`);
                }
            } catch (error) {
                console.error(`[BatchAudio] SFX/BGM error for panel ${panel.id}:`, error);
            }
        }

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: AsyncTaskStatus.SUCCEEDED,
                progress: 100,
                resultUrl: audioUrl || undefined,
            }
        });

        emitTaskUpdate({
            projectId: task.projectId,
            taskId: task.id,
            panelId: task.panelId,
            status: AsyncTaskStatus.SUCCEEDED,
            progress: 100,
            resultUrl: audioUrl || undefined,
        });

        if (task.externalId) {
            await updateBatchProgress(task.projectId, task.externalId);
        }

        return { taskId: task.id, status: "SUCCEEDED", updated: true };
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

        if (task.externalId) {
            await updateBatchProgress(task.projectId, task.externalId);
        }

        return { taskId: task.id, status: "FAILED", error: errorMessage, updated: true };
    }
}
