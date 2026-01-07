import prisma from "@/lib/db";
import { AsyncTaskStatus, AsyncTask } from "@prisma/client";
import { emitTaskUpdate, emitTaskComplete } from "@/lib/socket";
import { type VideoDirectorConfig } from "@/lib/ai/configBuilder";
import { loadPanelDataForAnalysis, performBatchAnalysis } from "@/app/api/episodes/[id]/video/analyze/aiAnalysis";
import { claimAsyncTask } from "@/lib/taskHandlers/taskClaim";
import { buildDurationBudget } from "@/lib/video/durationBudget";
import { getAnalysisConfig } from "@/lib/config/server";
import { getContinuationChainContext } from "@/lib/panels/chainCalculation";
import {
    applyAudioDirectorPlanToPanels,
    generateAudioDirectorPlan,
    type AudioDirectorInputPanel,
} from "@/lib/audio/directorPlan";
import type { AudioDirectorPlan } from "@/types/audioDirectorPlan";
import type { SoundDesignSpec } from "@/types/episode";
import { generateBatchFromEpisode } from "@/lib/audio/sunoSoundDesignGenerator";

interface AnalysisTaskMetadata {
    target: string;
    panelCount: number;
    scope: "audio" | "video" | "all";
    lastProcessedIndex: number;
    configs: VideoDirectorConfig[];
    error?: string;
    durationBudgetByPanelId?: Record<string, number>;
    audioDirectorPlan?: AudioDirectorPlan;
    perceptionImage?: { enabled: boolean };
}

export async function handleAIAnalysisTask(task: AsyncTask) {
    if (task.status !== AsyncTaskStatus.PENDING && task.status !== AsyncTaskStatus.RUNNING) {
        return null; // Task is already terminal
    }
    if (!(await claimAsyncTask(task))) return null;

    // Parse metadata
    let metadata: AnalysisTaskMetadata;
    try {
        metadata = typeof task.metadata === 'string' ? JSON.parse(task.metadata) : task.metadata;
        if (!metadata || !metadata.target) throw new Error("Invalid metadata");

        // Initialize defaults if missing
        if (typeof metadata.lastProcessedIndex !== 'number') metadata.lastProcessedIndex = 0;
        if (!metadata.configs) metadata.configs = [];
    } catch (e) {
        console.error(`Invalid metadata for task ${task.id}:`, e);
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: AsyncTaskStatus.FAILED,
                error: "Invalid task metadata"
            }
        });
        return { taskId: task.id, status: AsyncTaskStatus.FAILED, updated: true };
    }

    const { episodeId } = task;
    const { scope, lastProcessedIndex, panelCount } = metadata;
    const analysisConfig = getAnalysisConfig().ai_analysis;

    // Check if task is already complete (shouldn't happen if logic is correct, but safe guard)
    if (lastProcessedIndex >= panelCount) {
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: AsyncTaskStatus.SUCCEEDED,
                progress: 100
            }
        });
        emitTaskComplete({
            episodeId,
            taskId: task.id,
            status: AsyncTaskStatus.SUCCEEDED,
            progress: 100,
            resultUrl: null // No result URL for this task type, data is in metadata
        });
        return { taskId: task.id, status: AsyncTaskStatus.SUCCEEDED, updated: true };
    }

    // Process a batch (e.g., 5 panels)
    const BATCH_SIZE = Math.max(1, Math.floor(analysisConfig.batch_size || 5));

    try {
        // Fetch episode and panels - we need to fetch afresh to get latest state
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                panels: {
                    orderBy: { order: "asc" },
                    include: {
                        scene: true,
                    },
                },
                characters: true,
                story: {
                    include: {
                        scenes: true
                    }
                }
            }
        });

        if (!episode) throw new Error("Episode not found");

        // Filter panels that were originally targeted (if we stored IDs, otherwise use all matching criteria)
        // For simplicity, we assume we process *all* panels or filtered list stored in metadata.
        // But since metadata might become huge if we store all IDs, we'll re-apply filters or just assume all episode panels for now if IDs aren't there.
        // A better approach: store `panelIds` in metadata if it was a filtered request.
        // Let's assume for now we scan the generic list based on index.

        // RE-FETCH LOGIC:
        // Ideally we should store the exact panel IDs to analyze in metadata.
        // For this implementation, I will rely on the `episode.panels` order being stable.
        let panelsToProcess = episode.panels;

        // If metadata has panelIds, filter by them
        const metadataWithPanelIds = metadata as AnalysisTaskMetadata & { panelIds?: string[] };
        if (metadataWithPanelIds.panelIds && Array.isArray(metadataWithPanelIds.panelIds)) {
            panelsToProcess = panelsToProcess.filter(p => metadataWithPanelIds.panelIds!.includes(p.id));
        }

        // Slice the batch
        const currentBatchPanels = panelsToProcess.slice(lastProcessedIndex, lastProcessedIndex + BATCH_SIZE);

        if (currentBatchPanels.length === 0) {
            // No more panels, mark as complete
            await prisma.asyncTask.update({
                where: { id: task.id },
                data: {
                    status: AsyncTaskStatus.SUCCEEDED,
                    progress: 100
                }
            });
            emitTaskComplete({
                episodeId,
                taskId: task.id,
                status: AsyncTaskStatus.SUCCEEDED,
                progress: 100
            });
            return { taskId: task.id, status: AsyncTaskStatus.SUCCEEDED, updated: true };
        }

        const targetDuration = episode.targetDuration || analysisConfig.duration_budget?.default_target_seconds || 180;
        const panelIndexById = new Map(episode.panels.map((panel, index) => [panel.id, index]));
        const chainPanels = episode.panels.map(panel => ({
            id: panel.id,
            previousPanelId: panel.previousPanelId,
            chainType: panel.chainType || null,
            action: panel.action,
            targetVideoDuration: panel.targetVideoDuration ?? null,
            videoDuration: panel.videoDuration ?? null,
            order: panel.order,
        }));
        const chainContextById = new Map<string, ReturnType<typeof getContinuationChainContext>>();
        for (const panel of chainPanels) {
            chainContextById.set(panel.id, getContinuationChainContext(panel, chainPanels));
        }
        const durationBudgetByPanelId = metadata.durationBudgetByPanelId
            || buildDurationBudget(
                panelsToProcess.map(panel => {
                    const panelIndex = panelIndexById.get(panel.id) ?? -1;
                    const prevPanel = panelIndex > 0 ? episode.panels[panelIndex - 1] : null;
                    const nextPanel = panelIndex >= 0 && panelIndex < episode.panels.length - 1
                        ? episode.panels[panelIndex + 1]
                        : null;
                    const chainContext = chainContextById.get(panel.id) || null;
                    return {
                        id: panel.id,
                        order: panel.order,
                        rhythmTag: panel.rhythmTag,
                        isExtension: !!chainContext?.isInChain,
                        isSceneStart: !prevPanel || prevPanel.sceneId !== panel.sceneId,
                        isSceneEnd: !nextPanel || nextPanel.sceneId !== panel.sceneId,
                        currentConfig: {
                            duration: panel.videoDuration ?? null,
                        },
                        durationLocked: panel.durationLocked,
                    };
                }),
                targetDuration,
                analysisConfig.duration_budget?.buffer_seconds ?? 2
            ).byPanelId;

        if (metadata.target === "audio_director") {
            const nextIndex = lastProcessedIndex + currentBatchPanels.length;
            const progress = Math.min(99, Math.round((nextIndex / panelsToProcess.length) * 100));
            const isComplete = nextIndex >= panelsToProcess.length;

            const updatedMetadata: AnalysisTaskMetadata = {
                ...metadata,
                lastProcessedIndex: nextIndex,
                durationBudgetByPanelId,
            };

            if (isComplete) {
                const audioDirectorPlan = await applyAudioDirectorPlanForEpisode(
                    episodeId,
                    episode,
                    targetDuration,
                    durationBudgetByPanelId
                );
                updatedMetadata.audioDirectorPlan = audioDirectorPlan;
            }

            const newStatus = isComplete ? AsyncTaskStatus.SUCCEEDED : AsyncTaskStatus.RUNNING;
            const finalProgress = isComplete ? 100 : progress;

            await prisma.asyncTask.update({
                where: { id: task.id },
                data: {
                    status: newStatus,
                    progress: finalProgress,
                    metadata: JSON.stringify(updatedMetadata),
                }
            });

            if (isComplete) {
                emitTaskComplete({
                    episodeId,
                    taskId: task.id,
                    status: AsyncTaskStatus.SUCCEEDED,
                    progress: 100
                });
            } else {
                emitTaskUpdate({
                    episodeId,
                    taskId: task.id,
                    status: AsyncTaskStatus.RUNNING,
                    progress: finalProgress
                });
            }

            return { taskId: task.id, status: newStatus, updated: true };
        }

        // Prepare data for analysis
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const panelsData = await loadPanelDataForAnalysis(
            episode as any,
            currentBatchPanels as any[],
            { perceptionImage: metadata.perceptionImage }
        );

        // Run Analysis with episode's target duration context
        const newConfigs = await performBatchAnalysis(panelsData, scope, episodeId, targetDuration, durationBudgetByPanelId);

        // Update Metadata
        const nextIndex = lastProcessedIndex + currentBatchPanels.length;
        const progress = Math.min(99, Math.round((nextIndex / panelsToProcess.length) * 100));

        const updatedMetadata = {
            ...metadata,
            lastProcessedIndex: nextIndex,
            configs: [...metadata.configs, ...newConfigs],
            durationBudgetByPanelId
        };

        // Determine if this was the last batch
        const isComplete = nextIndex >= panelsToProcess.length;
        const newStatus = isComplete ? AsyncTaskStatus.SUCCEEDED : AsyncTaskStatus.RUNNING;
        const finalProgress = isComplete ? 100 : progress;

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: newStatus,
                progress: finalProgress,
                metadata: JSON.stringify(updatedMetadata)
            }
        });

        if (isComplete) {
            if (scope === "audio" || scope === "all") {
                const audioDirectorPlan = await applyAudioDirectorPlanForEpisode(
                    episodeId,
                    episode,
                    targetDuration,
                    durationBudgetByPanelId
                );
                updatedMetadata.audioDirectorPlan = audioDirectorPlan;

                await prisma.asyncTask.update({
                    where: { id: task.id },
                    data: {
                        metadata: JSON.stringify(updatedMetadata)
                    }
                });
            }
            emitTaskComplete({
                episodeId,
                taskId: task.id,
                status: AsyncTaskStatus.SUCCEEDED,
                progress: 100
            });
        } else {
            emitTaskUpdate({
                episodeId,
                taskId: task.id,
                status: AsyncTaskStatus.RUNNING,
                progress: finalProgress
            });
        }

        return { taskId: task.id, status: newStatus, updated: true };

    } catch (error) {
        console.error(`AI Analysis failed for task ${task.id}:`, error);
        const errorMsg = error instanceof Error ? error.message : "Unknown error";

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: AsyncTaskStatus.FAILED,
                error: errorMsg,
                progress: 100
            }
        });

        emitTaskUpdate({
            episodeId,
            taskId: task.id,
            status: AsyncTaskStatus.FAILED,
            progress: 100,
            error: errorMsg
        });

        return { taskId: task.id, status: AsyncTaskStatus.FAILED, updated: true, error: errorMsg };
    }
}

async function applyAudioDirectorPlanForEpisode(
    episodeId: string,
    episode: {
        panels: Array<{
            id: string;
            order: number;
            sceneId: string | null;
            emotion: string | null;
            rhythmTag: string | null;
            videoDuration: number | null;
            dialogue: string | null;
            narration: string | null;
            soundDesignSpec: string | null;
        }>;
        audioDirectorAutoGenerateBgm?: boolean | null;
        story?: {
            scenes?: Array<{
                id: string;
                mood: string | null;
            }>;
        } | null;
    },
    targetDuration: number,
    durationBudgetByPanelId?: Record<string, number>
): Promise<AudioDirectorPlan> {
    const sceneMoodById = new Map(
        (episode.story?.scenes || []).map(scene => [scene.id, scene.mood])
    );
    const directorPanels: AudioDirectorInputPanel[] = episode.panels.map(panel => ({
        id: panel.id,
        order: panel.order,
        sceneId: panel.sceneId,
        sceneMood: panel.sceneId ? sceneMoodById.get(panel.sceneId) || null : null,
        emotion: panel.emotion,
        rhythmTag: panel.rhythmTag,
        videoDuration: panel.videoDuration,
        dialogue: panel.dialogue,
        narration: panel.narration,
        soundDesignSpec: panel.soundDesignSpec as string | SoundDesignSpec | null,
    }));

    const audioDirectorPlan = await generateAudioDirectorPlan(directorPanels, targetDuration);
    const panelUpdates = applyAudioDirectorPlanToPanels(
        audioDirectorPlan,
        directorPanels,
        durationBudgetByPanelId
    );

    const updateOps = [
        prisma.episode.update({
            where: { id: episodeId },
            data: { audioDirectorPlan: JSON.stringify(audioDirectorPlan) },
        }),
        ...panelUpdates.map(update => prisma.panel.update({
            where: { id: update.panelId },
            data: { soundDesignSpec: update.soundDesignSpec },
        })),
    ];

    await prisma.$transaction(updateOps);

    const apiKey = process.env.SUNO_API_KEY;
    if (apiKey && audioDirectorPlan.segments.length > 0 && episode.audioDirectorAutoGenerateBgm !== false) {
        const segmentPanelIds = Array.from(new Set(audioDirectorPlan.segments.map(segment => segment.startPanelId)));
        await generateBatchFromEpisode(episodeId, apiKey, {
            generateBGM: true,
            generateSFX: false,
            panelIds: segmentPanelIds,
        });
    }

    return audioDirectorPlan;
}
