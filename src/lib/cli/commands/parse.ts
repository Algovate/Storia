import { AsyncTaskType } from "@prisma/client";
import prisma from "@/lib/infra/db";
import { setVerboseMode, verbose, isVerbose } from "@/lib/cli/utils/logger";

export interface ParseCommandOptions {
	detailLevel?: "low" | "medium" | "high";
	wait?: boolean;
	timeout?: number;
	editingBuffer?: number;
	verbose?: boolean;
}

/**
 * Parsed task metadata structure
 */
interface ParsedTaskMetadata {
	message?: string;
	step?: string;
	seriesContext?: {
		characters?: number;
		locations?: number;
		items?: number;
	};
	scriptResult?: {
		beats?: Array<{ id?: string; title?: string; summary?: string }>;
		detailLevel?: string;
	};
	beatValidation?: {
		passed?: number;
		failed?: number;
		total?: number;
	};
	parseResult?: {
		characters?: Array<{ name?: string; storyRole?: string }>;
		items?: Array<{ name?: string; type?: string }>;
		scenes?: Array<{ name?: string; panels?: unknown[] }>;
		shotTimeline?: {
			panelsWithTimeline?: number;
			totalPanels?: number;
			averagePhases?: number;
			coverage?: number;
		};
	};
	actionExpansion?: {
		expanded?: number;
		failed?: number;
		total?: number;
		averageLength?: number;
	};
	locations?: Array<{ name?: string; setting?: string }>;
	result?: {
		sceneCount?: number;
		panelCount?: number;
		characters?: Array<unknown>;
		newCharacters?: Array<unknown>;
		newScenes?: Array<unknown>;
		newItems?: Array<unknown>;
		script?: { beats?: Array<unknown> };
		shotTimeline?: {
			panelsWithTimeline?: number;
			totalPanels?: number;
			coverage?: number;
		};
	};
	metrics?: {
		seriesContextTime?: number | string;
		scriptGenerationTime?: number | string;
		scriptValidationTime?: number | string;
		parseStoryTime?: number | string;
		mappingValidationTime?: number | string;
		actionExpansionTime?: number | string;
		actionExpansionCount?: number;
		actionExpansionFailed?: number;
		saveToDbTime?: number | string;
		totalTime?: number | string;
	};
}

/**
 * Parse task metadata from database format
 */
function parseTaskMetadata(metadata: unknown): ParsedTaskMetadata | null {
	if (!metadata) return null;
	
	try {
		const metadataStr = typeof metadata === 'string' ? metadata : JSON.stringify(metadata);
		const parsed = JSON.parse(metadataStr);
		if (parsed && typeof parsed === 'object') {
			return parsed as ParsedTaskMetadata;
		}
	} catch {
		// Ignore parse errors
	}
	
	return null;
}

/**
 * Extract step message from metadata
 */
function extractStepMessage(metadata: ParsedTaskMetadata | null, progress: number | null): string {
	if (metadata?.message) {
		return String(metadata.message);
	}
	if (metadata?.step) {
		return String(metadata.step);
	}
	
	// Fallback heuristics based on progress
	if (progress === null) return '等待中';
	if (progress < 10) return '初始化';
	if (progress < 30) return '生成剧本';
	if (progress < 40) return '解析故事';
	if (progress < 60) return '扩展动作';
	if (progress < 90) return '保存到数据库';
	return '完成';
}

/**
 * Wait for async task completion by polling
 */
async function waitForTaskCompletion(
	taskId: string,
	timeoutSeconds: number,
): Promise<void> {
	const startTime = Date.now();
	const timeoutMs = timeoutSeconds * 1000;
	let lastProgress: number | null = null;

	if (isVerbose()) {
		verbose(`Task created: ${taskId}`);
		verbose(`Waiting for task completion (timeout: ${timeoutSeconds}s)`);
	} else {
		console.log(`Waiting... (Task: ${taskId})`);
	}

	while (Date.now() - startTime < timeoutMs) {
		const task = await prisma.asyncTask.findUnique({
			where: { id: taskId },
			select: {
				status: true,
				progress: true,
				error: true,
				metadata: true
			},
		});

		if (!task) {
			throw new Error(`Task not found: ${taskId}`);
		}

		const parsedMetadata = parseTaskMetadata(task.metadata);
		const stepMessage = extractStepMessage(parsedMetadata, task.progress);

		// Show progress if it changed
		if (task.progress !== null && task.progress !== lastProgress) {
			const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
			
			if (isVerbose()) {
				// In verbose mode, show detailed progress on new line
				console.log(`\nProgress: \x1b[33m${task.progress}%\x1b[0m | ${stepMessage}`);
				verbose(`Step: ${stepMessage} | Elapsed: ${elapsed}s`);
				
				// Display detailed feedback if available
				if (parsedMetadata) {
					displayVerboseFeedback(parsedMetadata, task.progress);
				}
			} else {
				// In normal mode, use inline progress
				process.stdout.write(`\r\x1b[KProgress: \x1b[33m${task.progress}%\x1b[0m | ${stepMessage}`);
			}
			
			lastProgress = task.progress;
		}

		// Check final status
		if (task.status === "SUCCEEDED") {
			if (isVerbose()) {
				console.log(); // New line
			} else {
				console.log(); // New line after inline progress
			}
			
			console.log("\x1b[32m✓ Parsing completed successfully\x1b[0m");
			
			// Display final summary in verbose mode
			if (isVerbose() && parsedMetadata) {
				displayFinalSummary(parsedMetadata);
			}
			
			return;
		}

		if (task.status === "FAILED") {
			console.log(); // New line
			throw new Error(`Parsing failed: ${task.error || "Unknown error"}`);
		}

		if (task.status === "CANCELLED") {
			console.log();
			throw new Error("Parsing was cancelled");
		}

		// Wait before next poll
		await new Promise((resolve) => setTimeout(resolve, 2000));
	}

	throw new Error(
		`Parsing timeout after ${timeoutSeconds} seconds. Task may still be running.`,
	);
}

/**
 * Display series context feedback (20-30%)
 */
function displaySeriesContextFeedback(
	ctx: ParsedTaskMetadata['seriesContext'],
	metrics: ParsedTaskMetadata['metrics']
): void {
	if (!ctx) return;
	
	if (ctx.characters !== undefined) {
		verbose(`  - Series characters: ${ctx.characters}`);
	}
	if (ctx.locations !== undefined) {
		verbose(`  - Series locations: ${ctx.locations}`);
	}
	if (ctx.items !== undefined) {
		verbose(`  - Series items: ${ctx.items}`);
	}
	
	const time = formatTimeMetric(metrics?.seriesContextTime);
	if (time) {
		verbose(`  - Time: ${time}`);
	}
}

/**
 * Display script generation feedback (30-35%)
 */
function displayScriptFeedback(
	script: ParsedTaskMetadata['scriptResult'],
	metrics: ParsedTaskMetadata['metrics']
): void {
	if (!script?.beats || !Array.isArray(script.beats)) return;
	
	verbose(`Beats generated: ${script.beats.length}`);
	// Show first few beats
	script.beats.slice(0, 6).forEach((beat, idx) => {
		const summary = beat.summary 
			? (beat.summary.length > 40 ? beat.summary.substring(0, 40) + '...' : beat.summary) 
			: '';
		verbose(`  - ${beat.id || `beat-${idx + 1}`}: "${beat.title || 'Untitled'}" - ${summary}`);
	});
	if (script.beats.length > 6) {
		verbose(`  ... and ${script.beats.length - 6} more beats`);
	}
	
	const time = formatTimeMetric(metrics?.scriptGenerationTime);
	if (time) {
		verbose(`  - Time: ${time}`);
	}
}

/**
 * Display beat validation feedback (35-40%)
 */
function displayBeatValidationFeedback(
	validation: ParsedTaskMetadata['beatValidation'],
	metrics: ParsedTaskMetadata['metrics']
): void {
	if (!validation?.total) return;
	
	verbose(`  - Passed: ${validation.passed || 0}/${validation.total} beats`);
	verbose(`  - Failed: ${validation.failed || 0} beats`);
	
	const time = formatTimeMetric(metrics?.scriptValidationTime);
	if (time) {
		verbose(`  - Time: ${time}`);
	}
}

/**
 * Display parse result feedback (40-50%)
 */
function displayParseResultFeedback(
	parse: ParsedTaskMetadata['parseResult'],
	metrics: ParsedTaskMetadata['metrics']
): void {
	if (!parse) return;
	
	if (parse.characters && Array.isArray(parse.characters)) {
		verbose(`Characters analyzed: ${parse.characters.length}`);
		parse.characters.slice(0, 5).forEach(char => {
			const role = char.storyRole === 'main' ? 'main' 
				: char.storyRole === 'supporting' ? 'supporting' 
				: 'minor';
			verbose(`  - ${char.name || 'Unknown'} (${role})`);
		});
		if (parse.characters.length > 5) {
			verbose(`  ... and ${parse.characters.length - 5} more characters`);
		}
	}
	
	if (parse.items && Array.isArray(parse.items)) {
		verbose(`Items found: ${parse.items.length}`);
		parse.items.slice(0, 5).forEach(item => {
			verbose(`  - ${item.name || 'Unknown'} (${item.type || 'unknown'})`);
		});
		if (parse.items.length > 5) {
			verbose(`  ... and ${parse.items.length - 5} more items`);
		}
	}
	
	if (parse.scenes && Array.isArray(parse.scenes)) {
		verbose(`Scenes created: ${parse.scenes.length}`);
		parse.scenes.forEach((scene, idx) => {
			const panelCount = Array.isArray(scene.panels) ? scene.panels.length : 0;
			verbose(`  - Scene ${idx + 1}: "${scene.name || 'Untitled'}" (${panelCount} panels)`);
		});
	}
	
	if (parse.shotTimeline) {
		const tl = parse.shotTimeline;
		verbose(`Shot timelines:`);
		verbose(`  - Panels with timeline: ${tl.panelsWithTimeline || 0}/${tl.totalPanels || 0}`);
		if (tl.averagePhases !== undefined) {
			verbose(`  - Average phases per timeline: ${tl.averagePhases.toFixed(1)}`);
		}
		if (tl.coverage !== undefined) {
			verbose(`  - Timeline coverage: ${(tl.coverage * 100).toFixed(1)}%`);
		}
	}
	
	const parseTime = formatTimeMetric(metrics?.parseStoryTime);
	const mappingTime = formatTimeMetric(metrics?.mappingValidationTime);
	if (parseTime) {
		verbose(`  - Parse time: ${parseTime}`);
	}
	if (mappingTime) {
		verbose(`  - Mapping validation time: ${mappingTime}`);
	}
}

/**
 * Display action expansion feedback (50-70%)
 */
function displayActionExpansionFeedback(
	expansion: ParsedTaskMetadata['actionExpansion'],
	metrics: ParsedTaskMetadata['metrics']
): void {
	if (!expansion?.total) return;
	
	verbose(`Action expansion summary:`);
	verbose(`  - Total panels: ${expansion.total}`);
	verbose(`  - Expanded: ${expansion.expanded || 0}`);
	verbose(`  - Failed: ${expansion.failed || 0}`);
	if (expansion.averageLength !== undefined) {
		verbose(`  - Average action length: ${Math.round(expansion.averageLength)} chars`);
	}
	
	const time = formatTimeMetric(metrics?.actionExpansionTime);
	if (time) {
		verbose(`  - Time: ${time}`);
	}
}

/**
 * Display locations feedback (80-100%)
 */
function displayLocationsFeedback(
	locations: ParsedTaskMetadata['locations'],
	metrics: ParsedTaskMetadata['metrics']
): void {
	if (!locations || !Array.isArray(locations)) return;
	
	verbose(`Locations created: ${locations.length}`);
	locations.forEach(loc => {
		verbose(`  - ${loc.name || 'Unknown'} (${loc.setting || 'unknown'})`);
	});
	
	const time = formatTimeMetric(metrics?.saveToDbTime);
	if (time) {
		verbose(`  - Save time: ${time}`);
	}
}

/**
 * Display verbose feedback based on progress and metadata
 * Uses relaxed progress ranges to ensure feedback is shown when available
 */
function displayVerboseFeedback(metadata: ParsedTaskMetadata, progress: number): void {
	const metrics = metadata.metrics;
	
	// Display feedback based on progress stage with relaxed ranges
	// This ensures feedback is shown even if progress slightly exceeds the expected range
	
	// Series context: 20-35% (relaxed upper bound)
	if (progress >= 20 && progress < 35 && metadata.seriesContext) {
		displaySeriesContextFeedback(metadata.seriesContext, metrics);
	}

	// Script generation: 30-40% (relaxed range to catch delayed updates)
	if (progress >= 30 && progress < 40 && metadata.scriptResult) {
		displayScriptFeedback(metadata.scriptResult, metrics);
	}

	// Beat validation: 35-45% (relaxed range)
	if (progress >= 35 && progress < 45 && metadata.beatValidation) {
		displayBeatValidationFeedback(metadata.beatValidation, metrics);
	}

	// Parse result: 40-60% (relaxed range to ensure it's shown)
	if (progress >= 40 && progress < 60 && metadata.parseResult) {
		displayParseResultFeedback(metadata.parseResult, metrics);
	}

	// Action expansion: 50-80% (relaxed range to show during entire expansion phase)
	if (progress >= 50 && progress < 80 && metadata.actionExpansion) {
		displayActionExpansionFeedback(metadata.actionExpansion, metrics);
	}

	// Locations: 80-100% (relaxed range)
	if (progress >= 80 && progress <= 100 && metadata.locations) {
		displayLocationsFeedback(metadata.locations, metrics);
	}
}

/**
 * Format time metric for display
 */
function formatTimeMetric(time: number | string | undefined): string | null {
	if (time === undefined) return null;
	return typeof time === 'number' ? (time / 1000).toFixed(2) + 's' : String(time);
}

/**
 * Display final result summary
 */
function displayFinalResultSummary(result: ParsedTaskMetadata['result']): void {
	if (!result) return;
	
	verbose(`Final result:`);
	if (result.sceneCount !== undefined) {
		verbose(`  - Scenes: ${result.sceneCount}`);
	}
	if (result.panelCount !== undefined) {
		verbose(`  - Panels: ${result.panelCount}`);
	}
	if (result.characters && Array.isArray(result.characters)) {
		const newCount = result.newCharacters ? result.newCharacters.length : 0;
		verbose(`  - Characters: ${result.characters.length}${newCount > 0 ? ` (${newCount} new)` : ''}`);
	}
	if (result.newScenes && Array.isArray(result.newScenes)) {
		verbose(`  - New scenes: ${result.newScenes.length}`);
	}
	if (result.newItems && Array.isArray(result.newItems)) {
		verbose(`  - New items: ${result.newItems.length}`);
	}
	if (result.script?.beats && Array.isArray(result.script.beats)) {
		verbose(`  - Beats: ${result.script.beats.length}`);
	}
	if (result.shotTimeline) {
		const tl = result.shotTimeline;
		if (tl.panelsWithTimeline !== undefined && tl.totalPanels !== undefined) {
			const coverage = tl.coverage !== undefined 
				? (tl.coverage * 100).toFixed(1) 
				: tl.totalPanels > 0 
					? ((tl.panelsWithTimeline / tl.totalPanels) * 100).toFixed(1) 
					: '0';
			verbose(`  - Shot timelines: ${tl.panelsWithTimeline}/${tl.totalPanels} panels (${coverage}% coverage)`);
		}
	}
}

/**
 * Display performance metrics
 */
function displayPerformanceMetrics(metrics: ParsedTaskMetadata['metrics']): void {
	if (!metrics) return;
	
	verbose(`Performance metrics:`);
	
	const seriesContextTime = formatTimeMetric(metrics.seriesContextTime);
	if (seriesContextTime) {
		verbose(`  - Series context: ${seriesContextTime}`);
	}
	
	const scriptTime = formatTimeMetric(metrics.scriptGenerationTime);
	if (scriptTime) {
		verbose(`  - Script generation: ${scriptTime}`);
	}
	
	const validationTime = formatTimeMetric(metrics.scriptValidationTime);
	if (validationTime) {
		verbose(`  - Script validation: ${validationTime}`);
	}
	
	const parseTime = formatTimeMetric(metrics.parseStoryTime);
	if (parseTime) {
		verbose(`  - Story parsing: ${parseTime}`);
	}
	
	const mappingTime = formatTimeMetric(metrics.mappingValidationTime);
	if (mappingTime) {
		verbose(`  - Mapping validation: ${mappingTime}`);
	}
	
	const expansionTime = formatTimeMetric(metrics.actionExpansionTime);
	if (expansionTime) {
		const count = metrics.actionExpansionCount || 0;
		const failed = metrics.actionExpansionFailed || 0;
		verbose(`  - Action expansion: ${expansionTime} (${count} expanded${failed > 0 ? `, ${failed} failed` : ''})`);
	}
	
	const saveTime = formatTimeMetric(metrics.saveToDbTime);
	if (saveTime) {
		verbose(`  - Database save: ${saveTime}`);
	}
	
	const totalTime = formatTimeMetric(metrics.totalTime);
	if (totalTime) {
		verbose(`  - Total time: ${totalTime}`);
	}
}

/**
 * Display final summary in verbose mode
 */
function displayFinalSummary(metadata: ParsedTaskMetadata): void {
	displayFinalResultSummary(metadata.result);
	displayPerformanceMetrics(metadata.metrics);
}

/**
 * Parse story for an episode
 */
export async function runParseCommand(
	episodeId: string,
	options: ParseCommandOptions = {},
) {
	const { detailLevel = "medium", wait = false, timeout = 600, verbose: verboseMode = false } = options;
	
	// Enable verbose mode if requested
	if (verboseMode) {
		setVerboseMode(true);
	}

	try {
		// Fetch episode with story and editingBuffer
		const episode = await prisma.episode.findUnique({
			where: { id: episodeId },
			select: {
				id: true,
				story: {
					select: {
						rawText: true,
					},
				},
				narrationPreference: true,
				targetDuration: true,
				sandiaoMode: true,
				representationType: true,
				editingBuffer: true,
			},
		});

		if (!episode) {
			console.error(`ERROR: Episode not found (ID: ${episodeId})`);
			process.exit(1);
		}

		if (!episode.story?.rawText) {
			console.error(`ERROR: No story text found for episode ${episodeId}`);
			console.error("Please add story text first.");
			process.exit(1);
		}

		const rawText = episode.story.rawText.trim();
		const editingBuffer = options.editingBuffer ?? episode.editingBuffer ?? 1.0;

		if (rawText.length < 10) {
			console.error(
				`ERROR: Story text too short (${rawText.length} characters)`,
			);
			console.error("Story text must be at least 10 characters long.");
			process.exit(1);
		}

		// Determine parameters from episode settings
		const narrationPreference =
			episode.narrationPreference === "auto" ||
				episode.narrationPreference === "low" ||
				episode.narrationPreference === "none"
				? (episode.narrationPreference as "auto" | "low" | "none")
				: "auto";

		const targetDuration = episode.targetDuration || 180;
		const panelCountRange =
			episode.sandiaoMode && episode.representationType === "comic"
				? { min: 9, max: 12 }
				: undefined;

		// Display Task Configuration
		console.log(`\x1b[36mParsing Story for Episode [${episodeId}]\x1b[0m`);
		const configParts = [
			`Detail: \x1b[33m${detailLevel}\x1b[0m`,
			`Target: \x1b[33m${targetDuration}s\x1b[0m`,
			`Input: ${rawText.length} chars`,
			`Narration: ${narrationPreference}`,
			`Buffer: ${editingBuffer}x`
		];
		console.log(configParts.join(' | ') + '\n');

		// Create Async Task
		const task = await prisma.asyncTask.create({
			data: {
				episodeId,
				type: AsyncTaskType.STORY_PARSING,
				status: "PENDING",
				metadata: JSON.stringify({
					rawText,
					detailLevel,
					narrationPreference,
					targetDuration,
					panelCountRange,
					editingBuffer,
				}),
			},
		});

		if (wait) {
			// Wait for task completion
			await waitForTaskCompletion(task.id, timeout);
		} else {
			console.log(`Task [${task.id}] is running in the background.`);
			console.log("Use --wait flag to wait for completion.");
		}
	} catch (error) {
		console.error(
			"ERROR:",
			error instanceof Error ? error.message : String(error),
		);
		process.exit(1);
	} finally {
		await prisma.$disconnect();
	}
}
