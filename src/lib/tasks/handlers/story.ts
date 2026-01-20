import prisma from "@/lib/infra/db";
import type { AsyncTask } from "@prisma/client";
import { generateStory, improveStory, parseStory, expandPanelActionIfNeeded } from "@/lib/ai/storyEngine";
import { generateScript, validateBeatQuality } from "@/lib/ai/scriptGenerator";
import { validateBeatPanelMapping } from "@/lib/story/beatSceneMapping";
import { StoryService } from "@/lib/episode/services/storyService";
import { emitTaskComplete, emitTaskUpdate } from "@/lib/ws";
import { claimAsyncTask } from "@/lib/tasks/handlers/taskClaim";
import { getAnalysisConfig } from "@/lib/config/server";
import { logger } from "@/lib/infra/logger"; // Import logger
import type { ScriptDetailLevel, ScriptResult } from "@/types/script";

interface StoryGenerationMetadata {
    type: "create" | "improve";
    prompt: string;
    currentText?: string;
    genre?: string;
    length?: string;
    representationType?: string;
    result?: string;
}

interface StoryParsingMetadata {
    rawText: string;
    narrationPreference?: "auto" | "low" | "none";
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

interface ParseMetrics {
    seriesContextTime?: number;
    scriptGenerationTime?: number;
    scriptValidationTime?: number;
    parseStoryTime?: number;
    mappingValidationTime?: number;
    actionExpansionTime?: number;
    actionExpansionCount?: number;
    actionExpansionFailed?: number;
    saveToDbTime?: number;
    totalTime?: number;
}

/**
 * Convert technical API errors to user-friendly Chinese messages
 */
function getUserFriendlyError(error: unknown): string {
    const errorMessage = error instanceof Error ? error.message : String(error);

    // Gemini API specific errors
    if (errorMessage.includes("location is not supported") || errorMessage.includes("FAILED_PRECONDITION")) {
        return "Gemini API 在当前地区不可用，请检查网络代理设置或联系管理员";
    }
    if (errorMessage.includes("RESOURCE_EXHAUSTED") || errorMessage.includes("quota")) {
        return "API 配额已用尽，请稍后重试或联系管理员";
    }
    if (errorMessage.includes("RATE_LIMIT") || errorMessage.includes("rate limit")) {
        return "请求过于频繁，请稍后重试";
    }
    if (errorMessage.includes("INVALID_API_KEY") || errorMessage.includes("API key")) {
        return "API 密钥无效，请检查配置";
    }
    if (errorMessage.includes("PERMISSION_DENIED")) {
        return "API 权限不足，请检查账户设置";
    }
    if (errorMessage.includes("UNAVAILABLE") || errorMessage.includes("503")) {
        return "AI 服务暂时不可用，请稍后重试";
    }
    if (errorMessage.includes("timeout") || errorMessage.includes("DEADLINE_EXCEEDED")) {
        return "请求超时，请稍后重试";
    }
    if (errorMessage.includes("network") || errorMessage.includes("Failed to fetch")) {
        return "网络连接失败，请检查网络设置";
    }

    // Return original if no match, but clean up common prefixes
    return errorMessage.replace(/^Error:\s*/i, "").slice(0, 200);
}

/**
 * Update task progress with optional message and feedback data
 */
async function updateProgress(
    task: AsyncTask,
    progress: number,
    message?: string,
    feedbackData?: Record<string, unknown>,
    metrics?: ParseMetrics
) {
    // Build metadata object
    const metadata: Record<string, unknown> = {};
    if (message) {
        metadata.message = message;
    }
    if (feedbackData) {
        Object.assign(metadata, feedbackData);
    }
    // Include metrics if provided
    if (metrics && Object.keys(metrics).length > 0) {
        metadata.metrics = metrics;
    }

    // Update database with metadata (for CLI polling)
    const currentTask = await prisma.asyncTask.findUnique({
        where: { id: task.id },
        select: { metadata: true }
    });
    
    let currentMetadata: Record<string, unknown> = {};
    try {
        if (currentTask?.metadata) {
            const parsed = typeof currentTask.metadata === 'string' 
                ? JSON.parse(currentTask.metadata) 
                : currentTask.metadata;
            if (typeof parsed === 'object' && parsed !== null) {
                currentMetadata = parsed as Record<string, unknown>;
            }
        }
    } catch {
        // Ignore parse errors
    }

    // Merge new feedback data into existing metadata
    // Preserve existing metrics and merge new ones
    const existingMetrics = currentMetadata.metrics as ParseMetrics | undefined;
    const mergedMetrics = metrics && Object.keys(metrics).length > 0
        ? { ...existingMetrics, ...metrics }
        : existingMetrics;
    
    const mergedMetadata = { 
        ...currentMetadata, 
        ...metadata,
        ...(mergedMetrics && { metrics: mergedMetrics })
    };

    await prisma.asyncTask.update({
        where: { id: task.id },
        data: { 
            progress, 
            status: "RUNNING",
            metadata: JSON.stringify(mergedMetadata)
        }
    });

    const payload: Parameters<typeof emitTaskUpdate>[0] = {
        taskId: task.id,
        episodeId: task.episodeId,
        status: "RUNNING",
        progress,
        metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
    };

    emitTaskUpdate(payload);
}

/**
 * Wrap a promise with timeout
 */
function withTimeout<T>(
    promise: Promise<T>,
    timeoutMs: number,
    errorMessage: string
): Promise<T> {
    const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error(errorMessage)), timeoutMs)
    );
    return Promise.race([promise, timeoutPromise]);
}


/**
 * Handle Story Generation Task
 */
export async function handleStoryGenerationTask(task: AsyncTask) {
    if (task.status !== "PENDING" && task.status !== "RUNNING") return null;
    if (!(await claimAsyncTask(task))) return null;

    try {
        // 1. Mark Running
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: "RUNNING", progress: 10 }
        });

        emitTaskUpdate({
            taskId: task.id,
            episodeId: task.episodeId,
            status: "RUNNING",
            progress: 10
        });

        const metadata = JSON.parse(task.metadata || "{}") as StoryGenerationMetadata;
        const { type, prompt, currentText, genre, length, representationType } = metadata;

        await updateProgress(task, 25, "准备生成故事");

        let result = "";

        if (type === "create") {
            result = await generateStory(prompt, { genre, length, representationType });
        } else if (type === "improve") {
            if (!currentText) throw new Error("Current text is required for improvement");
            result = await improveStory(currentText, prompt);
        } else {
            throw new Error("Invalid generation type");
        }

        await updateProgress(task, 75, "整理生成结果");

        const completionMetadata = { ...metadata, result };

        // Save result to Story if successful
        if (result) {
            try {
                // Find story associated with episode
                const story = await prisma.story.findFirst({
                    where: { episodeId: task.episodeId }
                });

                if (story) {
                    await prisma.story.update({
                        where: { id: story.id },
                        data: { rawText: result }
                    });
                } else {
                    // Create story if not exists
                    await prisma.story.create({
                        data: {
                            episodeId: task.episodeId,
                            rawText: result
                        }
                    });
                }
            } catch (dbError) {
                logger.error("[StoryTask] Failed to save result to DB:", dbError as Error);
                // Don't fail the task if save fails, user still gets result in metadata
            }
        }

        // 2. Mark Succeeded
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
            metadata: { result }
        });

        return { taskId: task.id, status: "SUCCEEDED", updated: true };

    } catch (error) {
        logger.error(`[StoryTask] Generation failed for task ${task.id}:`, error as Error);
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

/**
 * Handle Story Parsing Task
 */
export async function handleStoryParsingTask(task: AsyncTask) {
    if (task.status !== "PENDING" && task.status !== "RUNNING") return null;
    if (!(await claimAsyncTask(task))) return null;

    const startTime = Date.now();
    const metrics: ParseMetrics = {};

    try {
        // 1. Initialize (10%)
        await updateProgress(task, 10, "初始化", undefined, metrics);

        const metadata = JSON.parse(task.metadata || "{}") as StoryParsingMetadata;
        const { rawText, narrationPreference, targetDuration, panelCountRange, editingBuffer } = metadata;

        const episode = await prisma.episode.findUnique({
            where: { id: task.episodeId },
        });

        if (!episode) {
            throw new Error("Episode not found");
        }

        // 2. Get series context (20%)
        const seriesContextStartTime = Date.now();
        let seriesContext = undefined;
        if (episode.seriesId) {
            await updateProgress(task, 20, "获取系列上下文", undefined, metrics);

            const [seriesCharacters, seriesLocations, seriesItems] = await Promise.all([
                prisma.seriesCharacter.findMany({
                    where: { seriesId: episode.seriesId },
                    select: { name: true, description: true, appearance: true }
                }),
                prisma.seriesLocation.findMany({
                    where: { seriesId: episode.seriesId },
                    select: { name: true, description: true, setting: true }
                }),
                prisma.seriesItem.findMany({
                    where: { seriesId: episode.seriesId },
                    select: { name: true, description: true, category: true }
                }),
            ]);

            if (seriesCharacters.length > 0 || seriesLocations.length > 0 || seriesItems.length > 0) {
                seriesContext = {
                    characters: seriesCharacters,
                    locations: seriesLocations,
                    items: seriesItems.map((i) => ({
                        name: i.name,
                        description: i.description,
                        type: i.category,
                    })),
                };
                
                // Update progress with series context info
                metrics.seriesContextTime = Date.now() - seriesContextStartTime;
                await updateProgress(task, 20, "获取系列上下文", {
                    seriesContext: {
                        characters: seriesContext.characters.length,
                        locations: seriesContext.locations.length,
                        items: seriesContext.items.length,
                    }
                }, metrics);
            } else {
                metrics.seriesContextTime = Date.now() - seriesContextStartTime;
            }
        } else {
            metrics.seriesContextTime = Date.now() - seriesContextStartTime;
        }

        // 3. Generate script (30%)
        const requestedDetailLevel = metadata.detailLevel || "medium";
        let scriptResult: ScriptResult | null = null;
        const analysisConfig = getAnalysisConfig().ai_analysis;
        const scriptTimeout = 300000; // 5 minutes

        try {
            await updateProgress(task, 30, "生成剧本", undefined, metrics);
            const scriptStartTime = Date.now();

            scriptResult = await withTimeout(
                generateScript(rawText, {
                    detailLevel: requestedDetailLevel,
                    representationType: episode.representationType,
                    enhanced: true, // Request enhanced beats with quality scores
                    episodeId: task.episodeId,
                }),
                scriptTimeout,
                "剧本生成超时（5分钟）"
            );

            metrics.scriptGenerationTime = Date.now() - scriptStartTime;

            // Update progress with script result summary
            if (scriptResult) {
                await updateProgress(task, 30, "生成剧本", {
                    scriptResult: {
                        beats: scriptResult.beats.map(b => ({
                            id: b.id,
                            title: b.title,
                            summary: b.summary ? (b.summary.length > 100 ? b.summary.substring(0, 100) + '...' : b.summary) : undefined,
                        })),
                        detailLevel: scriptResult.detailLevel,
                    }
                }, metrics);
            }

            // 4. Validate beat quality (35%)
            if (scriptResult.beats.length > 0) {
                if (analysisConfig.beat_validation?.enabled) {
                    await updateProgress(task, 35, "验证 beat 质量", undefined, metrics);
                    const validationStartTime = Date.now();

                    const validation = await validateBeatQuality(scriptResult.beats);
                    metrics.scriptValidationTime = Date.now() - validationStartTime;

                    if (validation.failed.length > 0) {
                        logger.warn(`[StoryTask] ${validation.failed.length}/${scriptResult.beats.length} beats failed validation`);
                        
                        // Log detailed failure reasons for debugging
                        validation.failed.slice(0, 3).forEach(({ beat, reason }) => {
                            logger.debug(`[StoryTask] Beat "${beat.id}" failed: ${reason}`);
                        });

                        // Improved strategy: Use passed beats if we have enough, otherwise try to fix failed beats
                        const minRequiredBeats = Math.max(1, Math.ceil(scriptResult.beats.length * 0.5)); // At least 50% needed
                        
                        if (validation.passed.length >= minRequiredBeats) {
                            // If we have enough passed beats, use only those
                            scriptResult = {
                                ...scriptResult,
                                beats: validation.passed
                            };
                            logger.info(`[StoryTask] Using ${validation.passed.length} validated beats (${validation.failed.length} filtered out)`);
                        } else if (validation.passed.length > 0) {
                            // Not enough passed beats, but we have some - use all but log warning
                            logger.warn(`[StoryTask] Only ${validation.passed.length} beats passed validation (minimum: ${minRequiredBeats}), using all beats with warnings`);
                            // Keep all beats but mark failed ones for potential manual review
                        } else {
                            // No beats passed validation - this is a critical issue
                            logger.error(`[StoryTask] All ${scriptResult.beats.length} beats failed validation!`);
                            // Still use all beats as fallback, but this indicates a serious problem
                            logger.warn(`[StoryTask] Using all beats despite validation failures - this may indicate a validation issue or poor AI output`);
                        }
                    } else {
                        logger.info(`[StoryTask] All ${scriptResult.beats.length} beats passed validation`);
                    }
                    
                    // Update progress with validation results
                    await updateProgress(task, 35, "验证 beat 质量", {
                        beatValidation: {
                            total: scriptResult.beats.length,
                            passed: validation.passed.length,
                            failed: validation.failed.length,
                        }
                    }, metrics);
                }
            }
        } catch (error) {
            logger.warn(`[StoryTask] Script generation failed, falling back to raw story:`, { error });
            // Continue without script
        }

        // 5. Parse Story (40%)
        await updateProgress(task, 40, "解析故事", undefined, metrics);
        const parseStartTime = Date.now();
        const parseTimeout = 600000; // 10 minutes

        const parsedData = await withTimeout(
            parseStory(rawText, {
                narrationPreference,
                targetDuration,
                panelCountRange,
                representationType: episode.representationType,
                seriesContext,
                scriptText: scriptResult?.scriptText,
                scriptBeats: scriptResult?.beats,
                scriptDetailLevel: scriptResult?.detailLevel || requestedDetailLevel,
                editingBuffer, // NEW: Pass editing buffer to parseStory
            }),
            parseTimeout,
            "故事解析超时（10分钟）"
        );

        metrics.parseStoryTime = Date.now() - parseStartTime;

        // Calculate shot timeline statistics
        let shotTimelineStats: {
            panelsWithTimeline: number;
            totalPanels: number;
            totalPhases: number;
            averagePhases: number;
            coverage: number;
        } | undefined;
        
        if (parsedData.scenes) {
            let totalPanels = 0;
            let panelsWithTimeline = 0;
            let totalPhases = 0;
            
            for (const scene of parsedData.scenes) {
                if (scene.panels) {
                    for (const panel of scene.panels) {
                        totalPanels++;
                        // Check if panel has shotTimeline (could be in different formats)
                        const panelData = panel as { shotTimeline?: unknown[] | unknown };
                        if (panelData.shotTimeline) {
                            panelsWithTimeline++;
                            if (Array.isArray(panelData.shotTimeline)) {
                                totalPhases += panelData.shotTimeline.length;
                            }
                        }
                    }
                }
            }
            
            if (totalPanels > 0) {
                shotTimelineStats = {
                    panelsWithTimeline,
                    totalPanels,
                    totalPhases,
                    averagePhases: panelsWithTimeline > 0 ? totalPhases / panelsWithTimeline : 0,
                    coverage: panelsWithTimeline / totalPanels,
                };
            }
        }

        // Update progress with parse result summary
        await updateProgress(task, 40, "解析故事", {
            parseResult: {
                characters: (parsedData.characters || []).map((c: unknown) => {
                    const char = c as { name?: string; storyRole?: string };
                    return {
                        name: char.name,
                        storyRole: char.storyRole,
                    };
                }),
                items: (parsedData.items || []).map((i: unknown) => {
                    const item = i as { name?: string; type?: string; category?: string };
                    return {
                        name: item.name,
                        type: item.type || item.category,
                    };
                }),
                scenes: (parsedData.scenes || []).map((s: unknown) => {
                    const scene = s as { name?: string; panels?: unknown[] };
                    return {
                        name: scene.name,
                        panels: scene.panels,
                    };
                }),
                shotTimeline: shotTimelineStats,
            }
        }, metrics);

        // Validate parsed data has required structure
        const typedParsedData = parsedData as {
            characters?: unknown[];
            scenes?: Array<{
                id?: string;
                name?: string;
                panels?: Array<{
                    action?: string;
                    dialogue?: string;
                    charactersOnScreen?: string[];
                    evidenceRefs?: Array<{ id?: string; content?: string } | string>;
                }>;
                setting?: string;
                evidenceRefs?: Array<{ id?: string; content?: string } | string>;
            }>;
        } | null | undefined;
        if (!typedParsedData || !Array.isArray(typedParsedData.characters) || !Array.isArray(typedParsedData.scenes)) {
            throw new Error("Failed to parse story data: invalid or incomplete response");
        }

        // 6. Validate beat-panel mapping (45%)
        if (scriptResult && scriptResult.beats.length > 0 && typedParsedData.scenes) {
            try {
                await updateProgress(task, 45, "验证 beat-panel 映射", undefined, metrics);
                const mappingStartTime = Date.now();

                // Convert ScriptBeat[] to EnhancedScriptBeat[] for validation
                const enhancedBeats = scriptResult.beats.map(beat => ({
                    ...beat,
                    qualityScore: {
                        completeness: beat.summary && beat.summary.length > 50 ? 0.9 : 0.6,
                        coherence: beat.dialogue ? 0.85 : 0.7,
                        visualClarity: beat.cameraHint ? 0.9 : 0.6,
                    }
                }));

                 
                const mappingValidation = validateBeatPanelMapping(
                    enhancedBeats,
                    typedParsedData.scenes as unknown as import("@/types/episode").Scene[],
                    rawText
                );

                metrics.mappingValidationTime = Date.now() - mappingStartTime;

                if (!mappingValidation.isValid && mappingValidation.issues.length > 0) {
                    logger.warn(`[StoryTask] Beat-Panel mapping validation found issues:`, { issues: mappingValidation.issues });
                } else {
                    logger.info(`[StoryTask] Beat-Panel mapping validation passed`);
                }
            } catch (validationError) {
                logger.warn(`[StoryTask] Beat-Panel mapping validation failed:`, { validationError });
                // Don't fail the task, just log the warning
            }
        }

        // 7. Auto-expand low-quality panel actions if enabled (50-60%)
        if (analysisConfig.action_expansion?.auto_expand && typedParsedData.scenes) {
            logger.info("[StoryTask] Auto-expanding low-quality panel actions...");

            // Collect all panels that need expansion
            type Scenes = NonNullable<typeof typedParsedData.scenes>;
            type PanelToExpand = {
                scene: Scenes[0];
                panel: NonNullable<Scenes[0]['panels']>[0];
                sceneIndex: number;
                panelIndex: number;
            };

            const panelsToExpand: PanelToExpand[] = [];
            for (let sceneIndex = 0; sceneIndex < typedParsedData.scenes.length; sceneIndex++) {
                const scene = typedParsedData.scenes[sceneIndex];
                if (!scene.panels) continue;

                for (let panelIndex = 0; panelIndex < scene.panels.length; panelIndex++) {
                    const panel = scene.panels[panelIndex];
                    if (panel.action) {
                        panelsToExpand.push({ scene, panel, sceneIndex, panelIndex });
                    }
                }
            }

            if (panelsToExpand.length > 0) {
                const BATCH_SIZE = 10; // Process 10 panels in parallel per batch
                const expansionTimeout = 120000; // 2 minutes per batch
                let expandedCount = 0;
                let failedCount = 0;
                const expansionStartTime = Date.now();

                for (let i = 0; i < panelsToExpand.length; i += BATCH_SIZE) {
                    const batch = panelsToExpand.slice(i, i + BATCH_SIZE);
                    const batchProgress = 50 + Math.floor((i / panelsToExpand.length) * 10);
                    await updateProgress(
                        task,
                        batchProgress,
                        `扩展动作描述 ${i + 1}-${Math.min(i + BATCH_SIZE, panelsToExpand.length)}/${panelsToExpand.length}`,
                        undefined,
                        metrics
                    );

                    const results = await Promise.allSettled(
                        batch.map(({ scene, panel }) => {
                            // panel.action is guaranteed to exist because we filter in panelsToExpand
                            const action = panel.action;
                            if (!action) {
                                return Promise.resolve("");
                            }
                            return withTimeout(
                                expandPanelActionIfNeeded(action, {
                                    characters: panel.charactersOnScreen,
                                    dialogue: panel.dialogue,
                                    setting: scene.setting,
                                }),
                                expansionTimeout,
                                `Action expansion timeout for panel`
                            );
                        })
                    );

                    // Process results
                    results.forEach((result, idx) => {
                        const { panel } = batch[idx];
                        if (result.status === 'fulfilled' && result.value !== panel.action) {
                            panel.action = result.value;
                            expandedCount++;
                        } else if (result.status === 'rejected') {
                            failedCount++;
                            const errorMsg = result.reason instanceof Error ? result.reason.message : String(result.reason);
                            logger.warn(`[StoryTask] Failed to expand action for panel:`, { errorMsg });
                        }
                    });

                    // Update metrics with current progress
                    metrics.actionExpansionTime = Date.now() - expansionStartTime;
                    metrics.actionExpansionCount = expandedCount;
                    metrics.actionExpansionFailed = failedCount;

                    // Update progress with current batch statistics
                    await updateProgress(
                        task,
                        batchProgress,
                        `扩展动作描述 ${i + 1}-${Math.min(i + BATCH_SIZE, panelsToExpand.length)}/${panelsToExpand.length}`,
                        {
                            actionExpansion: {
                                total: panelsToExpand.length,
                                expanded: expandedCount,
                                failed: failedCount,
                                processed: Math.min(i + BATCH_SIZE, panelsToExpand.length),
                            }
                        },
                        metrics
                    );
                }

                metrics.actionExpansionTime = Date.now() - expansionStartTime;
                metrics.actionExpansionCount = expandedCount;
                metrics.actionExpansionFailed = failedCount;

                if (expandedCount > 0) {
                    logger.info(`[StoryTask] Expanded ${expandedCount} panel actions (${failedCount} failed)`);
                }

                // Calculate average action length
                let totalActionLength = 0;
                let actionCount = 0;
                for (const scene of typedParsedData.scenes) {
                    if (scene.panels) {
                        for (const panel of scene.panels) {
                            if (panel.action) {
                                totalActionLength += panel.action.length;
                                actionCount++;
                            }
                        }
                    }
                }
                const averageLength = actionCount > 0 ? totalActionLength / actionCount : 0;

                await updateProgress(task, 60, `完成动作描述扩展（${expandedCount} 个成功，${failedCount} 个失败）`, {
                    actionExpansion: {
                        total: panelsToExpand.length,
                        expanded: expandedCount,
                        failed: failedCount,
                        averageLength: Math.round(averageLength),
                    }
                }, metrics);
            }
        }

        // 8. Save to DB (80%)
        await updateProgress(task, 80, "保存到数据库", undefined, metrics);
        const saveStartTime = Date.now();
        const saveTimeout = 180000; // 3 minutes

        const result = await withTimeout(
            StoryService.saveParsedStory(
                task.episodeId,
                rawText,
                parsedData as import("@/lib/types/story").ParsedStoryData,
                narrationPreference,
                scriptResult || undefined,
                editingBuffer // NEW: Pass editing buffer to StoryService
            ),
            saveTimeout,
            "保存到数据库超时（3分钟）"
        );

        metrics.saveToDbTime = Date.now() - saveStartTime;

        // Update progress with locations info
        if (result.story?.scenes) {
            const locations: Array<{ name?: string; setting?: string }> = [];
            for (const scene of result.story.scenes) {
                if (scene.episodeLocation) {
                    locations.push({
                        name: scene.episodeLocation.name || undefined,
                        setting: scene.episodeLocation.setting || undefined,
                    });
                }
            }
            if (locations.length > 0) {
                await updateProgress(task, 80, "保存到数据库", {
                    locations: locations.slice(0, 10), // Limit to first 10
                }, metrics);
            }
        }

        // 9. Calculate total time and prepare completion result
        metrics.totalTime = Date.now() - startTime;

        // Log performance metrics
        logger.info(`[StoryTask] Performance metrics:`, {
            totalTime: `${(metrics.totalTime / 1000).toFixed(2)}s`,
            seriesContext: metrics.seriesContextTime ? `${(metrics.seriesContextTime / 1000).toFixed(2)}s` : 'N/A',
            scriptGeneration: metrics.scriptGenerationTime ? `${(metrics.scriptGenerationTime / 1000).toFixed(2)}s` : 'N/A',
            parseStory: metrics.parseStoryTime ? `${(metrics.parseStoryTime / 1000).toFixed(2)}s` : 'N/A',
            actionExpansion: metrics.actionExpansionTime ? `${(metrics.actionExpansionTime / 1000).toFixed(2)}s (${metrics.actionExpansionCount || 0} expanded)` : 'N/A',
            saveToDb: metrics.saveToDbTime ? `${(metrics.saveToDbTime / 1000).toFixed(2)}s` : 'N/A',
        });

        // Warn if any step took too long
        if (metrics.parseStoryTime && metrics.parseStoryTime > 300000) {
            logger.warn(`[StoryTask] Parse story took ${(metrics.parseStoryTime / 1000).toFixed(2)}s, consider optimizing`);
        }
        if (metrics.actionExpansionTime && metrics.actionExpansionTime > 120000) {
            logger.warn(`[StoryTask] Action expansion took ${(metrics.actionExpansionTime / 1000).toFixed(2)}s, consider increasing batch size`);
        }

        const completionResult = {
            story: result.story,
            // ParsedStoryData vs Transformed characters... StoryService returns what UI needs usually.
            // But we need to be careful about JSON size constraints if we send huge payload via socket.
            // Socket.io standard limit is 1MB. Story data should be small enough.
            characters: result.characters,
            sceneCount: result.sceneCount,
            panelCount: result.panelCount,
            message: `成功解析 ${result.sceneCount} 个场景，${result.panelCount} 个分镜，发现 ${result.newItems.length} 个新物品`,
            // New assets that can be promoted to series
            newCharacters: result.newCharacters,
            newScenes: result.newScenes,
            newItems: result.newItems,
            script: scriptResult
                ? {
                    scriptText: scriptResult.scriptText,
                    beats: scriptResult.beats,
                    detailLevel: scriptResult.detailLevel,
                }
                : undefined,
        };

        const completionMetadata = {
            ...metadata,
            result: completionResult,
            metrics
        };

        // 10. Mark Succeeded (100%)
        await updateProgress(task, 100, "完成", undefined, metrics);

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
