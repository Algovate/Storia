import prisma from "@/lib/infra/db";
import { AsyncTaskStatus, AsyncTask } from "@prisma/client";
import { emitTaskUpdate, emitTaskComplete } from "@/lib/ws";
import { type VideoDirectorConfig } from "@/lib/ai/configBuilder";
import { loadPanelDataForAnalysis, performBatchAnalysis } from "@/app/api/episodes/[id]/video/analyze/aiAnalysis";
import { claimAsyncTask } from "@/lib/tasks/handlers/taskClaim";
import { buildDurationBudget } from "@/lib/video/durationBudget";
import { getAnalysisConfig } from "@/lib/config/server";
import { parsePanelKeyframes } from "@/lib/panels/keyframes";
import {
    applyAudioDirectorPlanToPanels,
    generateAudioDirectorPlan,
    type AudioDirectorInputPanel,
} from "@/lib/audio/directorPlan";
import type { AudioDirectorPlan } from "@/types/audioDirectorPlan";
import type { SoundDesignSpec } from "@/types/episode";
import { generateBatchFromEpisode } from "@/lib/audio/sunoSoundDesignGenerator";
import type { Panel, Character } from "@/types/episode";
import { estimateDuration } from "@/lib/audio/speechTimeline";
import { LogTimer } from "@/lib/infra/performance-logger";
import { logger } from "@/lib/infra/logger"; // Import logger
import { EPISODE_DEFAULTS } from "@/lib/schemas/episodeSchemas";

interface AnalysisTaskMetadata {
    target: string;
    panelCount: number;
    scope: "audio" | "video" | "all";
    lastProcessedIndex: number;
    configs: VideoDirectorConfig[];
    error?: string;
    // durationBudgetByPanelId is a Record<string, number>
    durationBudgetByPanelId?: Record<string, number>;
    audioDirectorPlan?: AudioDirectorPlan;
    perceptionImage?: { enabled: boolean };
    panelIds?: string[];
}

export async function handleAIAnalysisTask(task: AsyncTask) {
    if (task.status !== AsyncTaskStatus.PENDING && task.status !== AsyncTaskStatus.RUNNING) {
        return null; // Task is already terminal
    }
    if (!(await claimAsyncTask(task))) return null;

    // 1. Parse Metadata
    const metadataResult = await parseTaskMetadata(task);
    if (!metadataResult.success || !metadataResult.metadata) {
        return { taskId: task.id, status: AsyncTaskStatus.FAILED, updated: true };
    }
    const metadata = metadataResult.metadata;

    const { episodeId } = task;
    const { scope, lastProcessedIndex, panelCount } = metadata;

    // 2. Check Completion (Quick check)
    if (lastProcessedIndex >= panelCount) {
        await markTaskAsSucceeded(task, episodeId, 100);
        return { taskId: task.id, status: AsyncTaskStatus.SUCCEEDED, updated: true };
    }

    try {
        // 3. Fetch Data
        const fetchTimer = LogTimer.start("FetchEpisodeData");
        const episode = await fetchEpisodeData(episodeId);
        fetchTimer.end();
        if (!episode) throw new Error("Episode not found");

        const analysisConfig = getAnalysisConfig().ai_analysis;
        const BATCH_SIZE = Math.max(1, Math.floor(analysisConfig.batch_size || 5));

        // 4. Determine Panels
        const { panelsToProcess, currentBatchPanels } = determinePanelsToProcess(
            episode.panels,
            metadata,
            BATCH_SIZE
        );

        if (currentBatchPanels.length === 0) {
            await markTaskAsSucceeded(task, episodeId, 100);
            return { taskId: task.id, status: AsyncTaskStatus.SUCCEEDED, updated: true };
        }

        // 5. Calculate Duration Budget (if needed)
        const { targetDuration, durationBudgetByPanelId } = calculateDurationBudget(
            episode,
            panelsToProcess,
            metadata,
            analysisConfig
        );

        // 6. Branch Logic
        if (metadata.target === "audio_director") {
            return await handleAudioDirectorTarget(
                task,
                episode,
                metadata,
                panelsToProcess,
                currentBatchPanels,
                lastProcessedIndex,
                targetDuration,
                durationBudgetByPanelId
            );
        } else {
            // Video / Generic Analysis
            return await handleGenericAnalysisTask(
                task,
                episode,
                metadata,
                panelsToProcess,
                currentBatchPanels,
                lastProcessedIndex,
                targetDuration,
                durationBudgetByPanelId,
                scope,
                analysisConfig
            );
        }

    } catch (error) {
        logger.error(`AI Analysis failed for task ${task.id}:`, error as Error);
        const errorMsg = error instanceof Error ? error.message : "Unknown error";
        await markTaskAsFailed(task, episodeId, errorMsg);
        return { taskId: task.id, status: AsyncTaskStatus.FAILED, updated: true, error: errorMsg };
    }
}

// ------------------------------------------------------------------
// Helper Functions
// ------------------------------------------------------------------

async function parseTaskMetadata(task: AsyncTask): Promise<{ success: boolean; metadata?: AnalysisTaskMetadata }> {
    try {
        const metadata: AnalysisTaskMetadata = typeof task.metadata === 'string' ? JSON.parse(task.metadata) : task.metadata;
        if (!metadata || !metadata.target) throw new Error("Invalid metadata");

        // Initialize defaults if missing
        if (typeof metadata.lastProcessedIndex !== 'number') metadata.lastProcessedIndex = 0;
        if (!metadata.configs) metadata.configs = [];

        return { success: true, metadata };
    } catch (e) {
        logger.error(`Invalid metadata for task ${task.id}:`, e as Error);
        try {
            await markTaskAsFailed(task, task.episodeId, "Invalid task metadata");
        } catch (markError: unknown) {
            // Task might have been deleted - safe to ignore
            // Check for Prisma error code safely
            const isP2025 = typeof markError === 'object' && markError !== null && 'code' in markError && (markError as { code: string }).code === 'P2025';
            if (!isP2025) throw markError;
        }
        return { success: false };
    }
}

async function markTaskAsSucceeded(task: AsyncTask, episodeId: string, progress: number, resultUrl: string | null = null) {
    try {
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: AsyncTaskStatus.SUCCEEDED,
                progress
            }
        });
        emitTaskComplete({
            episodeId,
            taskId: task.id,
            status: AsyncTaskStatus.SUCCEEDED,
            progress,
            resultUrl
        });
    } catch (error: unknown) {
        // P2025: Task was deleted/cancelled by another process - safe to ignore
        const isP2025 = typeof error === 'object' && error !== null && 'code' in error && (error as { code: string }).code === 'P2025';
        if (isP2025) {
            logger.info(`Task ${task.id} was already deleted/cancelled, skipping success update`);
            return;
        }
        throw error;
    }
}

async function markTaskAsFailed(task: AsyncTask, episodeId: string, errorMsg: string) {
    try {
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
    } catch (error: unknown) {
        // P2025: Task was deleted/cancelled by another process - safe to ignore
        const isP2025 = typeof error === 'object' && error !== null && 'code' in error && (error as { code: string }).code === 'P2025';
        if (isP2025) {
            logger.info(`Task ${task.id} was already deleted/cancelled, skipping failure update`);
            return;
        }
        throw error;
    }
}

// Type that matches what we get from Prisma.
type DetailedEpisode = Awaited<ReturnType<typeof fetchEpisodeData>>;
type DetailedPanel = NonNullable<DetailedEpisode>['panels'][number];

async function fetchEpisodeData(episodeId: string) {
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
                    scenes: {
                        include: {
                            episodeLocation: true,
                        }
                    }
                }
            }
        }
    });
    return episode;
}

function determinePanelsToProcess(
    allPanels: DetailedPanel[],
    metadata: AnalysisTaskMetadata,
    batchSize: number
) {
    let panelsToProcess = allPanels;
    if (metadata.panelIds && Array.isArray(metadata.panelIds)) {
        panelsToProcess = panelsToProcess.filter(p => metadata.panelIds!.includes(p.id));
    }
    const currentBatchPanels = panelsToProcess.slice(metadata.lastProcessedIndex, metadata.lastProcessedIndex + batchSize);
    return { panelsToProcess, currentBatchPanels };
}

function calculateDurationBudget(
    episode: NonNullable<DetailedEpisode>,
    panelsToProcess: DetailedPanel[],
    metadata: AnalysisTaskMetadata,
    analysisConfig: ReturnType<typeof getAnalysisConfig>['ai_analysis']
) {
    const targetDuration = episode.targetDuration || analysisConfig.duration_budget?.default_target_seconds || EPISODE_DEFAULTS.targetDuration;

    // If we already have a budget, return it
    if (metadata.durationBudgetByPanelId) {
        return { targetDuration, durationBudgetByPanelId: metadata.durationBudgetByPanelId };
    }

    const panelIndexById = new Map(episode.panels.map((panel, index) => [panel.id, index]));
    const durationBudgetByPanelId = buildDurationBudget(

        panelsToProcess.map(panel => {
            const panelIndex = panelIndexById.get(panel.id) ?? -1;
            const prevPanel = panelIndex > 0 ? episode.panels[panelIndex - 1] : null;
            const nextPanel = panelIndex >= 0 && panelIndex < episode.panels.length - 1
                ? episode.panels[panelIndex + 1]
                : null;
            const hasKeyframes = parsePanelKeyframes(panel.keyframes).length > 0;

            // Calculate speech duration (Dialogue + Narration)
            const dialogueDuration = panel.dialogue ? estimateDuration(panel.dialogue) : 0;
            const narrationDuration = panel.narration ? estimateDuration(panel.narration) : 0;
            // Overlap logic: In simple comic mode, they usually play sequentially or overlap is minimal.
            // For safety in "Director" mode, assuming sequential or dominant one is safer to avoid cutting.
            // Let's assume sequential for maximum safety, or just max if they happen strictly in parallel.
            // Given speechTimeline.ts currently stacks them sequentially (currentTime += ...), sum is correct.
            const totalSpeechDuration = dialogueDuration + narrationDuration;

            return {
                id: panel.id,
                order: panel.order,
                rhythmTag: panel.rhythmTag,
                isExtension: hasKeyframes,
                isSceneStart: !prevPanel || prevPanel.sceneId !== panel.sceneId,
                isSceneEnd: !nextPanel || nextPanel.sceneId !== panel.sceneId,
                currentConfig: {
                    duration: panel.videoDuration ?? null,
                },
                durationLocked: panel.durationLocked,
                minSpeechDuration: totalSpeechDuration
            };
        }),
        targetDuration,
        analysisConfig.duration_budget?.buffer_seconds ?? 2
    ).byPanelId;

    return { targetDuration, durationBudgetByPanelId };
}

async function handleAudioDirectorTarget(
    task: AsyncTask,
    episode: NonNullable<DetailedEpisode>,
    metadata: AnalysisTaskMetadata,
    panelsToProcess: DetailedPanel[],
    currentBatchPanels: DetailedPanel[],
    lastProcessedIndex: number,
    targetDuration: number,
    durationBudgetByPanelId: Record<string, number>
) {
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
            task.episodeId,
            episode,
            targetDuration,
            durationBudgetByPanelId
        );
        updatedMetadata.audioDirectorPlan = audioDirectorPlan;
    }

    const newStatus = isComplete ? AsyncTaskStatus.SUCCEEDED : AsyncTaskStatus.RUNNING;
    const finalProgress = isComplete ? 100 : progress;

    try {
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
                episodeId: task.episodeId,
                taskId: task.id,
                status: AsyncTaskStatus.SUCCEEDED,
                progress: 100
            });
        } else {
            emitTaskUpdate({
                episodeId: task.episodeId,
                taskId: task.id,
                status: AsyncTaskStatus.RUNNING,
                progress: finalProgress
            });
        }
    } catch (error: unknown) {
        // P2025: Task was deleted/cancelled by another process - safe to ignore
        const isP2025 = typeof error === 'object' && error !== null && 'code' in error && (error as { code: string }).code === 'P2025';
        if (isP2025) {
            logger.info(`Task ${task.id} was already deleted/cancelled, skipping audio director update`);
            return { taskId: task.id, status: AsyncTaskStatus.CANCELLED, updated: false };
        }
        throw error;
    }

    return { taskId: task.id, status: newStatus, updated: true };
}

async function handleGenericAnalysisTask(
    task: AsyncTask,
    episode: NonNullable<DetailedEpisode>,
    metadata: AnalysisTaskMetadata,
    panelsToProcess: DetailedPanel[],
    currentBatchPanels: DetailedPanel[],
    lastProcessedIndex: number,
    targetDuration: number,
    durationBudgetByPanelId: Record<string, number>,
    scope: "audio" | "video" | "all",
    analysisConfig: ReturnType<typeof getAnalysisConfig>['ai_analysis']
) {
    // 1. Prepare data
    // Cast to any to bypass strict compatibility check with configMapper's stricter type definition
    // which expects SoundDesignSpec object but implementation handles string.

    const loadTimer = LogTimer.start("LoadPanelDataForAnalysis");
    const panelsData = await loadPanelDataForAnalysis(
        episode as unknown as import("@/types/episode").Episode & { panels: import("@/types/episode").Panel[] },
        currentBatchPanels as unknown as import("@/types/episode").Panel[],
        { perceptionImage: metadata.perceptionImage }
    );
    loadTimer.end();

    // 2. Perform Analysis
    const enableEnrichment = analysisConfig.enrich_panel?.enabled ?? true;

    const performTimer = LogTimer.start("PerformBatchAnalysis");
    const newConfigs = await performBatchAnalysis(
        panelsData,
        scope,
        task.episodeId,
        targetDuration,
        durationBudgetByPanelId,
        episode.videoModel,
        enableEnrichment
    );
    performTimer.end();

    // 3. Update Metadata
    const nextIndex = lastProcessedIndex + currentBatchPanels.length;
    const progress = Math.min(99, Math.round((nextIndex / panelsToProcess.length) * 100));

    // Explicitly cast to remove possible undefineds if pushed directly, though spread handles it
    const configList = metadata.configs || [];
    const updatedMetadata: AnalysisTaskMetadata = {
        ...metadata,
        lastProcessedIndex: nextIndex,
        configs: [...configList, ...newConfigs],
        durationBudgetByPanelId
    };

    const isComplete = nextIndex >= panelsToProcess.length;
    const newStatus = isComplete ? AsyncTaskStatus.SUCCEEDED : AsyncTaskStatus.RUNNING;
    const finalProgress = isComplete ? 100 : progress;

    try {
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
                    task.episodeId,
                    episode,
                    targetDuration,
                    durationBudgetByPanelId
                );
                updatedMetadata.audioDirectorPlan = audioDirectorPlan;

                try {
                    await prisma.asyncTask.update({
                        where: { id: task.id },
                        data: {
                            metadata: JSON.stringify(updatedMetadata)
                        }
                    });
                } catch (metadataError: unknown) {
                    const isP2025 = typeof metadataError === 'object' && metadataError !== null && 'code' in metadataError && (metadataError as { code: string }).code === 'P2025';
                    if (isP2025) {
                        logger.info(`Task ${task.id} was deleted during audio director plan update`);
                        return { taskId: task.id, status: AsyncTaskStatus.CANCELLED, updated: false };
                    }
                    throw metadataError;
                }
            }
            emitTaskComplete({
                episodeId: task.episodeId,
                taskId: task.id,
                status: AsyncTaskStatus.SUCCEEDED,
                progress: 100
            });
        } else {
            emitTaskUpdate({
                episodeId: task.episodeId,
                taskId: task.id,
                status: AsyncTaskStatus.RUNNING,
                progress: finalProgress
            });
        }
    } catch (error: unknown) {
        // P2025: Task was deleted/cancelled by another process - safe to ignore
        const isP2025 = typeof error === 'object' && error !== null && 'code' in error && (error as { code: string }).code === 'P2025';
        if (isP2025) {
            logger.info(`Task ${task.id} was already deleted/cancelled, skipping generic analysis update`);
            return { taskId: task.id, status: AsyncTaskStatus.CANCELLED, updated: false };
        }
        throw error;
    }

    return { taskId: task.id, status: newStatus, updated: true };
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
            keyframes?: string | null;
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
        keyframes: parsePanelKeyframes(panel.keyframes),
    }));

    const audioDirectorPlan = await generateAudioDirectorPlan(episodeId, directorPanels, targetDuration);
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

    // const apiKey = process.env.SUNO_API_KEY;
    /* 
    // AUTO-GENERATION DISABLED: 
    // User feedback indicates this is premature. Users want to review the plan before generating assets.
    // The BGM generation can be triggered manually from the SmartVideoConfigDialog.
    
    if (apiKey && audioDirectorPlan.segments.length > 0 && episode.audioDirectorAutoGenerateBgm !== false) {
        const segmentPanelIds = Array.from(new Set(audioDirectorPlan.segments.map(segment => segment.startPanelId)));
        await generateBatchFromEpisode(episodeId, apiKey, {
            generateBGM: true,
            generateSFX: false,
            panelIds: segmentPanelIds,
        });
    }
    */

    return audioDirectorPlan;
}
