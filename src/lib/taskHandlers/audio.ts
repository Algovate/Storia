import prisma from "@/lib/db";
import { AsyncTaskType, AsyncTaskStatus } from "@prisma/client";
import { generatePanelSpeech } from "@/lib/audio/generation";
import { generateFromSoundDesignSpec } from "@/lib/audio/sunoSoundDesignGenerator";
import { emitTaskUpdate } from "@/lib/socket";
import { parseBatchMetadata, updateBatchProgress } from "./batchUtils";
import { claimAsyncTask } from "@/lib/taskHandlers/taskClaim";

interface TaskResult {
    taskId: string;
    status: string;
    error?: string;
    updated?: boolean;
}

function parseTaskMetadata(metadata?: string | null): {
    skipExisting?: boolean;
    batchId?: string;
    total?: number;
    generateSfx?: boolean;
} {
    const batchMeta = parseBatchMetadata(metadata);
    const parsed = metadata ? (() => {
        try {
            return JSON.parse(metadata) as { skipExisting?: boolean; generateSfx?: boolean };
        } catch {
            return {};
        }
    })() : {};

    return {
        ...batchMeta,
        skipExisting: parsed.skipExisting,
        generateSfx: parsed.generateSfx,
    };
}

export async function handleAudioTaskExecution(task: {
    id: string;
    episodeId: string;
    panelId: string | null;
    metadata: string | null;
    externalId: string | null;
    status: string;
    updatedAt: Date;
}): Promise<TaskResult | null> {
    if (!task.panelId) {
        return { taskId: task.id, status: "skipped", error: "Missing panelId" };
    }
    if (task.status !== "PENDING" && task.status !== "RUNNING") return null;
    if (!(await claimAsyncTask(task))) return null;

    const metadata = parseTaskMetadata(task.metadata);
    const batchId = metadata.batchId || null;
    const batchTotal = metadata.total || 0;
    // Default to false to separate Speech and SFX generation
    const shouldGenerateSfx = !!metadata.generateSfx;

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

    let audioUrl: string | null = null;
    let speechResult: Awaited<ReturnType<typeof generatePanelSpeech>> | null = null;

    try {
        const panel = await prisma.panel.findUnique({
            where: { id: task.panelId },
            include: {
                scene: true,
                episode: {
                    include: {
                        characters: { include: { referenceImages: true } }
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
            speechResult = await generatePanelSpeech(panel, {});
            audioUrl = speechResult.audioUrl;

            // Update metadata with actual generation info
            const updatedMetadata = JSON.stringify({
                ...metadata,
                text: speechResult.textToSpeak?.substring(0, 100),
                isNarration: speechResult.isNarration,
                voiceId: speechResult.voiceId,
                prompt: speechResult.promptText,
            });

            await prisma.asyncTask.update({
                where: { id: task.id },
                data: {
                    metadata: updatedMetadata
                }
            }).catch(console.error);
        } else {
            audioUrl = panel.audioUrl;
        }

        const apiKey = process.env.SUNO_API_KEY;
        if (apiKey && shouldGenerateSfx) {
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

        // Update panel with generated audioUrl
        if (audioUrl && shouldGenerateSpeech) {
            await prisma.panel.update({
                where: { id: task.panelId },
                data: {
                    audioUrl,
                    audioPrompt: speechResult?.promptText ?? null
                }
            });
            console.log(`[AudioTask] Updated panel ${task.panelId} audioUrl: ${audioUrl}`);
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
            episodeId: task.episodeId,
            taskId: task.id,
            panelId: task.panelId,
            status: AsyncTaskStatus.SUCCEEDED,
            progress: 100,
            resultUrl: audioUrl || undefined,
        });

        if (batchId && batchTotal > 0) {
            await updateBatchProgress(
                task.episodeId,
                batchId,
                AsyncTaskType.AUDIO_GENERATION,
                batchTotal,
                "audio"
            );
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
                AsyncTaskType.AUDIO_GENERATION,
                batchTotal,
                "audio"
            );
        }

        return { taskId: task.id, status: "FAILED", error: errorMessage, updated: true };
    }
}
