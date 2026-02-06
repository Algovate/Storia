
import prisma from "@/lib/infra/db";
import { logger } from "@/lib/infra/logger";
import type { AsyncTask } from "@prisma/client";
import { emitTaskComplete } from "@/lib/ws";
import { claimAsyncTask } from "@/lib/tasks/handlers/taskClaim";
import { EPISODE_DEFAULTS } from "@/lib/schemas/episodeSchemas";
import type { ScriptResult, ScriptDetailLevel } from "@/types/script";
import type { RepresentationType } from "@/lib/style/profiles";

import {
    getUserFriendlyError,
    updateProgress,
    type ParseMetrics,
    type StoryParsingSyncResult
} from "./common";

// Import steps
import { fetchSeriesContext } from "./steps/fetchSeriesContext";
import { generateScriptWithTimeout } from "./steps/generateScript";
import { parseStoryWithTimeout } from "./steps/parseStory";
import { expandStartFrames } from "./steps/expandStartFrames";
import { saveStoryToDb } from "./steps/saveStory";
import { generateShotTimelines } from "./steps/generateShotTimelines";

interface StoryParsingMetadata {
    rawText: string;
    narrationPreference?: "auto" | "low" | "none";
    videoMode?: "dialogue" | "narrative";
    targetDuration?: number;
    panelCountRange?: { min: number; max: number };
    detailLevel?: ScriptDetailLevel;
    editingBuffer?: number;
    result?: {
        story: unknown;
        characters: unknown[];
        sceneCount: number;
        panelCount: number;
        message: string;
    };
    metrics?: ParseMetrics;
}

export interface StoryParsingSyncOptions {
    detailLevel: "low" | "medium" | "high";
    narrationPreference: "auto" | "low" | "none";
    videoMode?: "dialogue" | "narrative";
    targetDuration: number;
    panelCountRange?: { min: number; max: number };
    editingBuffer: number;
    representationType?: RepresentationType;
    clearExisting?: boolean;
}

/**
 * Process story parsing synchronously (for CLI direct execution)
 */
export async function processStoryParsingSync(
    episodeId: string,
    rawText: string,
    options: StoryParsingSyncOptions,
    onProgress?: (progress: number, message: string, feedbackData?: Record<string, unknown>, metrics?: ParseMetrics) => void | Promise<void>
): Promise<StoryParsingSyncResult> {
    const startTime = Date.now();
    const metrics: ParseMetrics = {};

    try {
        // 1. Initialize (10%)
        if (onProgress) {
            await onProgress(10, "初始化", undefined, metrics);
        }

        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: { series: true },
        });

        if (!episode) {
            throw new Error("Episode not found");
        }

        // Parse sanitization configs
        let episodeSanitizationConfig: import("@/types/episode").EpisodeSanitizationConfig | null = null;
        let seriesSanitizationConfig: import("@/types/episode").SeriesSanitizationConfig | null = null;

        if (episode.sanitizationConfig) {
            try {
                const configStr = typeof episode.sanitizationConfig === "string"
                    ? episode.sanitizationConfig
                    : JSON.stringify(episode.sanitizationConfig);
                episodeSanitizationConfig = JSON.parse(configStr);
            } catch {
                logger.warn("[StoryTask] Failed to parse episode sanitizationConfig");
            }
        }

        if (episode.series?.sanitizationConfig) {
            try {
                const configStr = typeof episode.series.sanitizationConfig === "string"
                    ? episode.series.sanitizationConfig
                    : JSON.stringify(episode.series.sanitizationConfig);
                seriesSanitizationConfig = JSON.parse(configStr);
            } catch {
                logger.warn("[StoryTask] Failed to parse series sanitizationConfig");
            }
        }

        // 2. Get series context (20%)
        const seriesContext = await fetchSeriesContext(episodeId, episode.seriesId, onProgress, metrics);

        // 3. Generate script (30%)
        const scriptResult = await generateScriptWithTimeout({
            rawText,
            detailLevel: options.detailLevel,
            representationType: options.representationType || episode.representationType,
            episodeId
        }, onProgress, metrics);

        // 5. Parse Story (40%) - Step 4 skipped in previous code numbering?
        const { parsedData, shotTimelineStats: initialShotTimelineStats } = await parseStoryWithTimeout({
            rawText,
            narrationPreference: options.narrationPreference,
            videoMode: options.videoMode,
            targetDuration: options.targetDuration,
            panelCountRange: options.panelCountRange,
            representationType: options.representationType || episode.representationType,
            seriesContext,
            storySummary: scriptResult?.storySummary,
            editingBuffer: options.editingBuffer,
        }, onProgress, metrics);

        // 7. Auto-expand low-quality start-frame descriptions (50-60%)
        await expandStartFrames(
            parsedData,
            { episodeSanitizationConfig, seriesSanitizationConfig },
            onProgress,
            metrics
        );

        // 8. Save to DB (80%)
        const saveResult = await saveStoryToDb({
            episodeId,
            rawText,
            parsedData,
            narrationPreference: options.narrationPreference,
            scriptResult,
            editingBuffer: options.editingBuffer,
            clearExisting: options.clearExisting
        }, onProgress, metrics);

        // 9. Generate Shot Timelines (90%)
        let shotTimelineStats = initialShotTimelineStats;
        shotTimelineStats = await generateShotTimelines(
            episodeId,
            saveResult.panelCount,
            shotTimelineStats,
            onProgress,
            metrics
        ) || undefined;

        // 10. Calculate total time and prepare completion result
        metrics.totalTime = Date.now() - startTime;

        // Log performance metrics
        logger.debug(`[StoryTask] Performance metrics:`, {
            totalTime: `${(metrics.totalTime / 1000).toFixed(2)}s`,
            seriesContext: metrics.seriesContextTime ? `${(metrics.seriesContextTime / 1000).toFixed(2)}s` : "N/A",
            scriptGeneration: metrics.scriptGenerationTime ? `${(metrics.scriptGenerationTime / 1000).toFixed(2)}s` : "N/A",
            parseStory: metrics.parseStoryTime ? `${(metrics.parseStoryTime / 1000).toFixed(2)}s` : "N/A",
            startFrameExpansion:
                metrics.startFrameExpansionTime
                    ? `${(metrics.startFrameExpansionTime / 1000).toFixed(2)}s (${metrics.startFrameExpansionCount ?? 0} expanded)`
                    : "N/A",
            saveToDb: metrics.saveToDbTime ? `${(metrics.saveToDbTime / 1000).toFixed(2)}s` : "N/A",
        });

        if (onProgress) {
            await onProgress(100, "完成", undefined, metrics);
        }

        return {
            story: saveResult.story,
            characters: saveResult.characters,
            sceneCount: saveResult.sceneCount,
            panelCount: saveResult.panelCount,
            newCharacters: saveResult.newCharacters,
            newScenes: saveResult.newScenes,
            newItems: saveResult.newItems,
            shotTimeline: shotTimelineStats,
            script: scriptResult
                ? {
                    storySummary: scriptResult.storySummary,
                    detailLevel: scriptResult.detailLevel,
                }
                : undefined,
        };

    } catch (error) {
        logger.error(`[StoryParsing] Parsing failed:`, error as Error);
        const errorMessage = getUserFriendlyError(error);
        throw new Error(errorMessage);
    }
}

/**
 * Handle Story Parsing Task (async task mode - for WebSocket Server)
 */
export async function handleStoryParsingTask(task: AsyncTask) {
    if (task.status !== "PENDING" && task.status !== "RUNNING") return null;
    if (!(await claimAsyncTask(task))) return null;

    const metadata = JSON.parse(task.metadata || "{}") as StoryParsingMetadata;
    const { rawText, narrationPreference, videoMode, targetDuration, panelCountRange, editingBuffer } = metadata;

    const episode = await prisma.episode.findUnique({
        where: { id: task.episodeId },
    });

    if (!episode) {
        throw new Error("Episode not found");
    }

    try {
        const result = await processStoryParsingSync(
            task.episodeId,
            rawText,
            {
                detailLevel: metadata.detailLevel || "medium",
                narrationPreference: narrationPreference || "auto",
                videoMode: videoMode,
                targetDuration: targetDuration || EPISODE_DEFAULTS.targetDuration,
                panelCountRange,
                editingBuffer: editingBuffer || 1.0,
                representationType: episode.representationType,
            },
            async (progress, message, feedbackData, metrics) => {
                // Update task progress in database
                await updateProgress(task, progress, message, feedbackData, metrics);
            }
        );

        const completionResult = {
            story: result.story,
            characters: result.characters,
            sceneCount: result.sceneCount,
            panelCount: result.panelCount,
            message: `成功解析 ${result.sceneCount} 个场景，${result.panelCount} 个分镜，发现 ${result.newItems.length} 个新物品`,
            newCharacters: result.newCharacters,
            newScenes: result.newScenes,
            newItems: result.newItems,
            script: result.script,
        };

        const completionMetadata = {
            ...metadata,
            result: completionResult,
            metrics: {} // Metrics are already in metadata from updateProgress
        };

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: "SUCCEEDED",
                progress: 100,
                metadata: JSON.stringify(completionMetadata),
            }
        });

        emitTaskComplete({
            taskId: task.id,
            episodeId: task.episodeId,
            status: "SUCCEEDED",
            progress: 100,
            metadata: { result: completionResult }
        });

        return { taskId: task.id, status: "SUCCEEDED", updated: true };

    } catch (error) {
        logger.error(`[StoryTask] Parsing failed for task ${task.id}:`, error as Error);
        const errorMessage = getUserFriendlyError(error);

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: "FAILED",
                error: errorMessage,
            }
        });

        emitTaskComplete({
            taskId: task.id,
            episodeId: task.episodeId,
            status: "FAILED",
            error: errorMessage
        });

        return { taskId: task.id, status: "FAILED", updated: true, error: errorMessage };
    }
}
