import prisma from "@/lib/infra/db";
import type { AsyncTask } from "@prisma/client";
import { generateStory, improveStory, parseStory, expandPanelActionIfNeeded, expandPanelActionsBatch, assessActionQuality } from "@/lib/ai/storyEngine";
import { generateScript, validateBeatQuality } from "@/lib/ai/scriptGenerator";
import { validateBeatPanelMapping } from "@/lib/story/beatSceneMapping";
import { StoryService } from "@/lib/episode/services/storyService";
import { emitTaskComplete, emitTaskUpdate } from "@/lib/ws";
import { claimAsyncTask } from "@/lib/tasks/handlers/taskClaim";
import { getAnalysisConfig } from "@/lib/config/server";
import { logger } from "@/lib/infra/logger"; // Import logger
import type { ScriptResult, ScriptDetailLevel } from "@/types/script";
import type { RepresentationType } from "@/lib/style/profiles";
import { EPISODE_DEFAULTS } from "@/lib/schemas/episodeSchemas";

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
 * 
 * Note: This function is designed to be non-blocking to avoid SQLite lock contention
 * when called from within long-running transactions. Errors are logged but not thrown.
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

    try {
        // Update database with metadata (for CLI polling)
        // Use a separate query to avoid lock contention with active transactions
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
    } catch (error) {
        // Log but don't throw - progress updates should not block the main transaction
        // SQLite can timeout when another transaction is active, which is expected behavior
        const errorMessage = error instanceof Error ? error.message : String(error);
        if (errorMessage.includes("timeout") || errorMessage.includes("P1008")) {
            // SQLite timeout is expected when called from within a transaction
            logger.debug(`[TaskProgress] Progress update skipped due to database lock (task: ${task.id}, progress: ${progress})`);
        } else {
            // Other errors should be logged as warnings
            logger.warn(`[TaskProgress] Failed to update progress for task ${task.id}:`, error as Error);
        }
        // Continue execution - progress update failure should not break the main flow
    }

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
 * Story parsing options for sync processing
 */
export interface StoryParsingSyncOptions {
	detailLevel: "low" | "medium" | "high";
	narrationPreference: "auto" | "low" | "none";
	targetDuration: number;
	panelCountRange?: { min: number; max: number };
	editingBuffer: number;
	representationType?: RepresentationType;
	/**
	 * Whether to clear existing characters before parsing.
	 * Default: true (clears all existing characters)
	 */
	clearExisting?: boolean;
}

/**
 * Story parsing result
 */
export interface StoryParsingSyncResult {
	story: unknown;
	characters: unknown[];
	sceneCount: number;
	panelCount: number;
	newCharacters: unknown[];
	newScenes: unknown[];
	newItems: unknown[];
	shotTimeline?: {
		panelsWithTimeline: number;
		totalPanels: number;
		totalPhases: number;
		averagePhases: number;
		coverage: number;
	};
	script?: ScriptResult;
}

/**
 * Accumulate save progress data
 */
function accumulateSaveProgress(
	current: import("@/lib/episode/services/storyService").SaveProgress & {
		itemsMatched?: Array<{ name: string; seriesName: string; method: string }>;
		locationsMatched?: Array<{ name: string; seriesName: string; method: string }>;
	},
	newProgress: Partial<import("@/lib/episode/services/storyService").SaveProgress & {
		itemsMatched?: Array<{ name: string; seriesName: string; method: string }>;
		locationsMatched?: Array<{ name: string; seriesName: string; method: string }>;
	}>
): import("@/lib/episode/services/storyService").SaveProgress & {
	itemsMatched?: Array<{ name: string; seriesName: string; method: string }>;
	locationsMatched?: Array<{ name: string; seriesName: string; method: string }>;
} {
	return {
		charactersCreated: [
			...(current.charactersCreated || []),
			...(newProgress.charactersCreated || [])
		],
		charactersMatched: [
			...(current.charactersMatched || []),
			...(newProgress.charactersMatched || [])
		],
		charactersUpdated: [
			...(current.charactersUpdated || []),
			...(newProgress.charactersUpdated || [])
		],
		itemsCreated: [
			...(current.itemsCreated || []),
			...(newProgress.itemsCreated || [])
		],
		itemsMatched: [
			...(current.itemsMatched || []),
			...(newProgress.itemsMatched || [])
		],
		scenesCreated: [
			...(current.scenesCreated || []),
			...(newProgress.scenesCreated || [])
		],
		locationsMatched: [
			...(current.locationsMatched || []),
			...(newProgress.locationsMatched || [])
		]
	};
}

/**
 * Detect operation message based on progress updates
 */
function detectOperationMessage(
	progress: import("@/lib/episode/services/storyService").SaveProgress & {
		itemsMatched?: Array<{ name: string; seriesName: string; method: string }>;
		locationsMatched?: Array<{ name: string; seriesName: string; method: string }>;
	},
	accumulated: import("@/lib/episode/services/storyService").SaveProgress & {
		itemsMatched?: Array<{ name: string; seriesName: string; method: string }>;
		locationsMatched?: Array<{ name: string; seriesName: string; method: string }>;
	},
	displayedOps: Set<string>
): string | null {
	// Helper to get unique names from array
	const getUniqueNames = <T extends { name: string }>(arr: T[] | undefined): Set<string> => {
		return new Set((arr || []).map(item => item.name));
	};

	// Check for character operations (match, create, or update) - merge into "处理角色"
	const hasCharacterOps = 
		(progress.charactersMatched?.length ?? 0) > 0 ||
		(progress.charactersCreated?.length ?? 0) > 0 ||
		(progress.charactersUpdated?.length ?? 0) > 0;

	if (hasCharacterOps && !displayedOps.has("characters")) {
		const matchedNames = getUniqueNames(accumulated.charactersMatched);
		const createdNames = getUniqueNames(accumulated.charactersCreated);
		const updatedNames = getUniqueNames(accumulated.charactersUpdated);
		const totalOps = matchedNames.size + createdNames.size + updatedNames.size;

		if (totalOps > 0) {
			displayedOps.add("characters");
			return "处理角色";
		}
	}

	// Check for item operations (match or create) - merge into "处理道具"
	const hasItemOps = 
		(progress.itemsMatched?.length ?? 0) > 0 ||
		(progress.itemsCreated?.length ?? 0) > 0;

	if (hasItemOps && !displayedOps.has("items")) {
		const matchedNames = getUniqueNames(accumulated.itemsMatched);
		const createdNames = getUniqueNames(accumulated.itemsCreated);
		const totalOps = matchedNames.size + createdNames.size;

		if (totalOps > 0) {
			displayedOps.add("items");
			return "处理道具";
		}
	}

	// Check for scene/location operations (match or create) - merge into "处理场景和分镜"
	const hasSceneOps = 
		(progress.locationsMatched?.length ?? 0) > 0 ||
		(progress.scenesCreated?.length ?? 0) > 0;

	if (hasSceneOps && !displayedOps.has("scenes")) {
		const matchedNames = getUniqueNames(accumulated.locationsMatched);
		const createdNames = getUniqueNames(accumulated.scenesCreated);
		const totalOps = matchedNames.size + createdNames.size;

		if (totalOps > 0) {
			displayedOps.add("scenes");
			return "处理场景和分镜";
		}
	}

	return null;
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

		const { detailLevel, narrationPreference, targetDuration, panelCountRange, editingBuffer, representationType } = options;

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
		const seriesContextStartTime = Date.now();
		let seriesContext = undefined;
		if (episode.seriesId) {
			if (onProgress) {
				await onProgress(20, "获取系列上下文", undefined, metrics);
			}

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
				if (onProgress) {
					await onProgress(20, "获取系列上下文", {
						seriesContext: {
							characters: seriesContext.characters.length,
							locations: seriesContext.locations.length,
							items: seriesContext.items.length,
						}
					}, metrics);
				}
            } else {
                metrics.seriesContextTime = Date.now() - seriesContextStartTime;
            }
        } else {
            metrics.seriesContextTime = Date.now() - seriesContextStartTime;
        }

		// 3. Generate script (30%)
		const requestedDetailLevel = detailLevel;
		let scriptResult: ScriptResult | null = null;
		const analysisConfig = getAnalysisConfig().ai_analysis;
		const scriptTimeout = 300000; // 5 minutes

		try {
			if (onProgress) {
				await onProgress(30, "生成剧本", undefined, metrics);
			}
			const scriptStartTime = Date.now();

			scriptResult = await withTimeout(
				generateScript(rawText, {
					detailLevel: requestedDetailLevel,
					representationType: representationType || episode.representationType,
					enhanced: true, // Request enhanced beats with quality scores
					episodeId: episodeId,
				}),
				scriptTimeout,
				"剧本生成超时（5分钟）"
			);

			metrics.scriptGenerationTime = Date.now() - scriptStartTime;

			// Update progress with script result summary
			if (scriptResult && onProgress) {
				await onProgress(30, "生成剧本", {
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
			if (scriptResult && scriptResult.beats.length > 0) {
				if (analysisConfig.beat_validation?.enabled) {
					if (onProgress) {
						await onProgress(35, "验证 beat 质量", undefined, metrics);
					}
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
                            logger.debug(`[StoryTask] Using ${validation.passed.length} validated beats (${validation.failed.length} filtered out)`);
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
                        logger.debug(`[StoryTask] All ${scriptResult.beats.length} beats passed validation`);
                    }

					// Update progress with validation results
					if (onProgress) {
						await onProgress(35, "验证 beat 质量", {
							beatValidation: {
								total: scriptResult.beats.length,
								passed: validation.passed.length,
								failed: validation.failed.length,
							}
						}, metrics);
					}
                }
            }
        } catch (error) {
            logger.warn(`[StoryTask] Script generation failed, falling back to raw story:`, { error });
            // Continue without script
        }

		// 5. Parse Story (40%)
		if (onProgress) {
			await onProgress(40, "解析故事", undefined, metrics);
		}
		const parseStartTime = Date.now();
		const parseTimeout = 600000; // 10 minutes

		const parsedData = await withTimeout(
			parseStory(rawText, {
				narrationPreference,
				targetDuration,
				panelCountRange,
				representationType: representationType || episode.representationType,
				seriesContext,
				scriptText: scriptResult?.scriptText,
				scriptBeats: scriptResult?.beats,
				editingBuffer,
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
		if (onProgress) {
			await onProgress(40, "解析故事", {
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
		}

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
				if (onProgress) {
					await onProgress(45, "验证 beat-panel 映射", undefined, metrics);
				}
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
                    logger.debug(`[StoryTask] Beat-Panel mapping validation passed`);
                }

                // Update progress with validation results
                if (onProgress) {
                    await onProgress(45, "验证 beat-panel 映射", {
                        beatPanelMappingValidation: {
                            isValid: mappingValidation.isValid,
                            issuesCount: mappingValidation.issues.length,
                            issues: mappingValidation.issues.length > 0 ? mappingValidation.issues : undefined,
                        }
                    }, metrics);
                }
            } catch (validationError) {
                logger.warn(`[StoryTask] Beat-Panel mapping validation failed:`, { validationError });
                // Don't fail the task, just log the warning
            }
        }

        // 7. Auto-expand low-quality panel actions if enabled (50-60%)
        if (analysisConfig.action_expansion?.auto_expand && typedParsedData.scenes) {
            logger.debug("[StoryTask] Auto-expanding low-quality panel actions...");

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
                        // Assess quality to determine if expansion is needed
                        const assessment = assessActionQuality(panel.action);
                        if (assessment.needsExpansion) {
                            panelsToExpand.push({ scene, panel, sceneIndex, panelIndex });
                        }
                    }
                }
            }

            if (panelsToExpand.length > 0) {
                const expansionStartTime = Date.now();
                let expandedCount = 0;
                let failedCount = 0;

                // Update progress
                if (onProgress) {
                    await onProgress(
                        50,
                        `扩展动作描述 1-${panelsToExpand.length}/${panelsToExpand.length}`,
                        undefined,
                        metrics
                    );
                }

                try {
                    // Prepare panel data for batch expansion
                    const panelData = panelsToExpand.map(({ scene, panel }) => {
                        let characters: string[] | null = null;
                        try {
                            const charsValue = panel.charactersOnScreen;
                            if (Array.isArray(charsValue)) {
                                // Already an array (from ParsedPanel)
                                characters = charsValue;
                            } else if (typeof charsValue === 'string') {
                                // JSON string (from database)
                                const parsed: unknown = JSON.parse(charsValue);
                                if (Array.isArray(parsed) && parsed.every((item): item is string => typeof item === 'string')) {
                                    characters = parsed;
                                }
                            }
                        } catch {
                            characters = null;
                        }

                        return {
                            action: panel.action || "",
                            characters: characters,
                            dialogue: panel.dialogue || null,
                            setting: scene.setting || null,
                        };
                    });

                    // Call batch expansion function
                    const expansionTimeout = 300000; // 5 minutes for batch processing
                    const expandedResults: Map<number, string> = await withTimeout(
                        expandPanelActionsBatch(panelData, {
                            sanitizationConfig: {
                                episode: episodeSanitizationConfig,
                                series: seriesSanitizationConfig,
                            },
                        }),
                        expansionTimeout,
                        "Batch action expansion timeout"
                    );

                    // Update panels with expanded actions
                    panelsToExpand.forEach(({ panel }, index) => {
                        const expandedAction = expandedResults.get(index);
                        if (expandedAction && expandedAction !== panel.action) {
                            panel.action = expandedAction;
                            expandedCount++;
                        } else if (!expandedAction) {
                            failedCount++;
                            logger.warn(`[StoryTask] Failed to expand action for panel at index ${index}`);
                        }
                    });

                } catch (error) {
                    const errorMsg = error instanceof Error ? error.message : String(error);
                    logger.error(`[StoryTask] Batch action expansion failed:`, { errorMsg });
                    
                    // Fallback: try individual expansion for remaining panels
                    logger.warn("[StoryTask] Falling back to individual expansion for failed panels");
                    failedCount = panelsToExpand.length;
                    
                    // Try individual expansion as fallback (but don't block the whole process)
                    for (let i = 0; i < panelsToExpand.length; i++) {
                        const { scene, panel } = panelsToExpand[i];
                        if (!panel.action) continue;
                        
                        try {
                            let characters: string[] | undefined = undefined;
                            try {
                                const charsValue = panel.charactersOnScreen;
                                if (Array.isArray(charsValue)) {
                                    // Already an array (from ParsedPanel)
                                    characters = charsValue;
                                } else if (typeof charsValue === 'string') {
                                    // JSON string (from database)
                                    const parsed: unknown = JSON.parse(charsValue);
                                    if (Array.isArray(parsed) && parsed.every((item): item is string => typeof item === 'string')) {
                                        characters = parsed;
                                    }
                                }
                            } catch {
                                // Ignore parse errors
                            }
                            
                            const expanded = await expandPanelActionIfNeeded(panel.action, {
                                characters: characters,
                                dialogue: panel.dialogue || undefined,
                                setting: scene.setting || undefined,
                                sanitizationConfig: {
                                    episode: episodeSanitizationConfig,
                                    series: seriesSanitizationConfig,
                                },
                            });
                            if (expanded !== panel.action) {
                                panel.action = expanded;
                                expandedCount++;
                                failedCount--;
                            }
                        } catch (fallbackError) {
                            logger.warn(`[StoryTask] Fallback expansion also failed for panel at index ${i}`, fallbackError as Error);
                        }
                    }
                }

                metrics.actionExpansionTime = Date.now() - expansionStartTime;
                metrics.actionExpansionCount = expandedCount;
                metrics.actionExpansionFailed = failedCount;

                if (expandedCount > 0) {
                    logger.debug(`[StoryTask] Expanded ${expandedCount} panel actions (${failedCount} failed)`);
                }

                // Update progress
                if (onProgress) {
                    await onProgress(
                        60,
                        `完成动作描述扩展（${expandedCount} 个成功，${failedCount} 个失败）`,
                        {
                            actionExpansion: {
                                total: panelsToExpand.length,
                                expanded: expandedCount,
                                failed: failedCount,
                                processed: panelsToExpand.length,
                            }
                        },
                        metrics
                    );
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

				if (onProgress) {
					await onProgress(60, `完成动作描述扩展（${expandedCount} 个成功，${failedCount} 个失败）`, {
						actionExpansion: {
							total: panelsToExpand.length,
							expanded: expandedCount,
							failed: failedCount,
							averageLength: Math.round(averageLength),
						}
					}, metrics);
				}
            }
        }

		// 8. Save to DB (80%)
		const saveStartTime = Date.now();
		const saveTimeout = 180000; // 3 minutes

		// Collect save progress for feedback and show business operation steps
		type SaveProgress = import("@/lib/episode/services/storyService").SaveProgress & {
			itemsMatched?: Array<{ name: string; seriesName: string; method: string }>;
			locationsMatched?: Array<{ name: string; seriesName: string; method: string }>;
		};
		let accumulatedSaveProgress: SaveProgress = {};
		
		// Track displayed operation types to avoid duplicates
		const displayedOperations = new Set<string>();

		const result = await withTimeout(
			StoryService.saveParsedStory(
				episodeId,
				rawText,
				parsedData as import("@/lib/types/story").ParsedStoryData,
				narrationPreference,
				scriptResult || undefined,
				editingBuffer,
				async (progress: SaveProgress) => {
					// Accumulate progress using helper function
					accumulatedSaveProgress = accumulateSaveProgress(accumulatedSaveProgress, progress);
					
					// Determine current operation type and show business message
					const operationMessage = detectOperationMessage(
						progress,
						accumulatedSaveProgress,
						displayedOperations
					);
					
					// Show business operation message if we have a new operation
					if (operationMessage && onProgress) {
						await onProgress(80, operationMessage, {
							saveProgress: accumulatedSaveProgress
						}, metrics);
					}
				},
				options.clearExisting ?? true
			),
			saveTimeout,
			"保存到数据库超时（3分钟）"
		);

		metrics.saveToDbTime = Date.now() - saveStartTime;

		// Send final save progress state after save is complete
		// Only show final result, not intermediate steps
		if (onProgress) {
			// Collect locations info if available
			const locations: Array<{ name?: string; setting?: string }> = [];
			if (result.story?.scenes) {
				for (const scene of result.story.scenes) {
					if (scene.episodeLocation) {
						locations.push({
							name: scene.episodeLocation.name || undefined,
							setting: scene.episodeLocation.setting || undefined,
						});
					}
				}
			}

			// Generate summary message with business information
			const parts: string[] = [];
			
			// Calculate character count (deduplicate by name)
			const matchedNames = new Set(accumulatedSaveProgress.charactersMatched?.map(m => m.name) || []);
			const createdNames = new Set(accumulatedSaveProgress.charactersCreated?.map(c => c.name) || []);
			const updatedNames = new Set(accumulatedSaveProgress.charactersUpdated?.map(u => u.name) || []);
			const allCharacterNames = new Set([...matchedNames, ...createdNames, ...updatedNames]);
			const characterCount = allCharacterNames.size;
			
			// Get scene and panel counts from result
			const sceneCount = result.sceneCount || 0;
			const panelCount = result.panelCount || 0;
			
			// Calculate item count (deduplicate by name)
			const matchedItemNames = new Set(accumulatedSaveProgress.itemsMatched?.map(m => m.name) || []);
			const createdItemNames = new Set(accumulatedSaveProgress.itemsCreated?.map(i => i.name) || []);
			const allItemNames = new Set([...matchedItemNames, ...createdItemNames]);
			const itemCount = allItemNames.size;
			
			// Build summary message
			if (characterCount > 0) {
				parts.push(`${characterCount} 个角色`);
			}
			if (sceneCount > 0) {
				parts.push(`${sceneCount} 个场景`);
			}
			if (panelCount > 0) {
				parts.push(`${panelCount} 个分镜`);
			}
			if (itemCount > 0) {
				parts.push(`${itemCount} 个道具`);
			}
			
			// Generate final message
			const summaryMessage = parts.length > 0 
				? `已保存 ${parts.join('、')}`
				: "保存完成";
			
			// Send final state with business summary message
			await onProgress(80, summaryMessage, {
				saveProgress: accumulatedSaveProgress,
				...(locations.length > 0 && { locations: locations.slice(0, 10) })
			}, metrics);
		}

		// 9. Calculate total time and prepare completion result
		metrics.totalTime = Date.now() - startTime;

        // Log performance metrics (debug level to avoid cluttering console in verbose mode)
        logger.debug(`[StoryTask] Performance metrics:`, {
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

		// 10. Mark Succeeded (100%)
		if (onProgress) {
			await onProgress(100, "完成", undefined, metrics);
		}

		return {
			story: result.story,
			characters: result.characters,
			sceneCount: result.sceneCount,
			panelCount: result.panelCount,
			newCharacters: result.newCharacters,
			newScenes: result.newScenes,
			newItems: result.newItems,
			shotTimeline: shotTimelineStats,
			script: scriptResult
				? {
					scriptText: scriptResult.scriptText,
					beats: scriptResult.beats,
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
	const { rawText, narrationPreference, targetDuration, panelCountRange, editingBuffer } = metadata;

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
