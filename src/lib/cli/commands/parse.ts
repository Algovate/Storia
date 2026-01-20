import prisma from "@/lib/infra/db";
import { setVerboseMode, setDebugMode, verbose, isVerbose, isDebug } from "@/lib/cli/utils/logger";

export interface ParseCommandOptions {
	detailLevel?: "low" | "medium" | "high";
	editingBuffer?: number;
	verbose?: boolean;
	debug?: boolean;
	/**
	 * Whether to clear existing characters before parsing.
	 * Default: true (clears all existing characters, scenes, items, locations)
	 * Set to false to preserve existing characters for updates.
	 */
	clearExisting?: boolean;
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
		processed?: number;
	};
	locations?: Array<{ name?: string; setting?: string }>;
	saveProgress?: {
		charactersCreated?: Array<{ name: string; isNew: boolean }>;
		charactersMatched?: Array<{ name: string; seriesName: string; method: string }>;
		charactersUpdated?: Array<{ name: string }>;
		itemsCreated?: Array<{ name: string; type?: string }>;
		itemsMatched?: Array<{ name: string; seriesName: string; method: string }>;
		scenesCreated?: Array<{ name: string; panelCount?: number }>;
		locationsMatched?: Array<{ name: string; seriesName: string; method: string }>;
	};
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
 * Display series context feedback (20-30%)
 */
function displaySeriesContextFeedback(
	ctx: ParsedTaskMetadata['seriesContext']
): void {
	if (!ctx) return;
	
	const parts: string[] = [];
	if (ctx.characters !== undefined) parts.push(`${ctx.characters} chars`);
	if (ctx.locations !== undefined) parts.push(`${ctx.locations} locs`);
	if (ctx.items !== undefined) parts.push(`${ctx.items} items`);
	
	if (parts.length > 0) {
		verbose(`📊 Context: ${parts.join(', ')}`);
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
	
	const time = formatTimeMetric(metrics?.scriptGenerationTime);
	const timeStr = time ? ` (${time})` : '';
	verbose(`📝 Script: ${script.beats.length} beats${timeStr}`);
	
	// Show only first 3 beats with titles
	if (script.beats.length > 0) {
		const beatTitles = script.beats.slice(0, 3).map(b => `"${b.title || b.id || 'Untitled'}"`).join(', ');
		if (script.beats.length > 3) {
			verbose(`  ${beatTitles} ... +${script.beats.length - 3} more`);
		} else {
			verbose(`  ${beatTitles}`);
		}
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
	
	const passed = validation.passed || 0;
	const failed = validation.failed || 0;
	if (failed > 0) {
		verbose(`✓ Validation: ${passed}/${validation.total} passed, ${failed} failed`);
	} else {
		verbose(`✓ Validation: ${passed}/${validation.total} passed`);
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
	
	const parts: string[] = [];
	
	if (parse.characters && Array.isArray(parse.characters)) {
		parts.push(`${parse.characters.length} characters`);
	}
	
	if (parse.items && Array.isArray(parse.items)) {
		parts.push(`${parse.items.length} items`);
	}
	
	if (parse.scenes && Array.isArray(parse.scenes)) {
		const totalPanels = parse.scenes.reduce((sum, s) => sum + (Array.isArray(s.panels) ? s.panels.length : 0), 0);
		parts.push(`${parse.scenes.length} scenes, ${totalPanels} panels`);
	}
	
	if (parse.shotTimeline) {
		const tl = parse.shotTimeline;
		if (tl.coverage !== undefined && tl.coverage > 0) {
			parts.push(`${(tl.coverage * 100).toFixed(0)}% timelines`);
		}
	}
	
	const parseTime = formatTimeMetric(metrics?.parseStoryTime);
	const timeStr = parseTime ? ` (${parseTime})` : '';
	
	if (parts.length > 0) {
		verbose(`🔍 Parsed: ${parts.join(', ')}${timeStr}`);
	}
	
	// Show character names in compact format
	if (parse.characters && Array.isArray(parse.characters) && parse.characters.length > 0) {
		const characterNames = parse.characters
			.filter(c => c.name)
			.slice(0, 5)
			.map(c => `"${c.name || 'Untitled'}"`)
			.join(', ');
		if (parse.characters.length > 5) {
			verbose(`  Characters: ${characterNames} ... +${parse.characters.length - 5} more`);
		} else {
			verbose(`  Characters: ${characterNames}`);
		}
	}
	
	// Show item names in compact format
	if (parse.items && Array.isArray(parse.items) && parse.items.length > 0) {
		const itemNames = parse.items
			.filter(i => i.name)
			.slice(0, 5)
			.map(i => `"${i.name || 'Untitled'}"`)
			.join(', ');
		if (parse.items.length > 5) {
			verbose(`  Items: ${itemNames} ... +${parse.items.length - 5} more`);
		} else {
			verbose(`  Items: ${itemNames}`);
		}
	}
	
	// Show scene names in compact format
	if (parse.scenes && Array.isArray(parse.scenes) && parse.scenes.length > 0) {
		const sceneNames = parse.scenes.slice(0, 5).map(s => `"${s.name || 'Untitled'}"`).join(', ');
		if (parse.scenes.length > 5) {
			verbose(`  Scenes: ${sceneNames} ... +${parse.scenes.length - 5} more`);
		} else {
			verbose(`  Scenes: ${sceneNames}`);
		}
	}
}

/**
 * Display action expansion feedback (50-70%)
 */
function displayActionExpansionFeedback(
	expansion: ParsedTaskMetadata['actionExpansion'],
	metrics: ParsedTaskMetadata['metrics'],
	previousExpansion?: ParsedTaskMetadata['actionExpansion']
): void {
	if (!expansion?.total) return;
	
	const isUpdate = previousExpansion !== undefined;
	
	// Show incremental changes if this is an update
	if (isUpdate && previousExpansion) {
		const expandedDelta = (expansion.expanded || 0) - (previousExpansion.expanded || 0);
		const processedDelta = (expansion.processed || 0) - (previousExpansion.processed || 0);
		
		// Only show if there are actual changes
		if (expandedDelta > 0 || processedDelta > 0) {
			const parts: string[] = [];
			if (processedDelta > 0) parts.push(`${expansion.processed || 0}/${expansion.total} processed (+${processedDelta})`);
			if (expandedDelta > 0) parts.push(`${expansion.expanded || 0} expanded (+${expandedDelta})`);
			if (parts.length > 0) {
				verbose(`⚡ Expansion: ${parts.join(', ')}`);
			}
			return;
		}
		// No changes, don't show anything
		return;
	}
	
	// Show summary for initial state (only once)
	const parts: string[] = [];
	parts.push(`${expansion.expanded || 0}/${expansion.total} expanded`);
	if (expansion.failed && expansion.failed > 0) {
		parts.push(`${expansion.failed} failed`);
	}
	
	const time = formatTimeMetric(metrics?.actionExpansionTime);
	if (time) {
		parts.push(time);
	}
	
	verbose(`⚡ Expansion: ${parts.join(', ')}`);
}

/**
 * Display locations feedback (80-100%)
 */
function displayLocationsFeedback(
	locations: ParsedTaskMetadata['locations']
): void {
	if (!locations || !Array.isArray(locations) || locations.length === 0) return;
	
	// Deduplicate locations by name
	const seen = new Set<string>();
	const uniqueLocations: Array<{ name: string; setting?: string }> = [];
	for (const loc of locations) {
		const name = loc.name || 'Unknown';
		if (!seen.has(name)) {
			seen.add(name);
			uniqueLocations.push({ name, setting: loc.setting });
		}
	}
	
	const locationNames = uniqueLocations.slice(0, 5).map(loc => `"${loc.name}"`).join(', ');
	if (uniqueLocations.length > 5) {
		verbose(`📍 Locations: ${locationNames} ... +${uniqueLocations.length - 5} more`);
	} else {
		verbose(`📍 Locations: ${locationNames}`);
	}
}

/**
 * Display save progress feedback (character creation, matching, etc.)
 * Shows complete list with clear distinction between matched and unmatched characters
 */
function displaySaveProgressFeedback(
	progress: ParsedTaskMetadata['saveProgress'],
	previousProgress?: ParsedTaskMetadata['saveProgress'],
	forceDisplay: boolean = false
): void {
	if (!progress) return;
	
	const currentMatchedCount = progress.charactersMatched?.length || 0;
	const currentCreatedCount = progress.charactersCreated?.length || 0;
	const currentUpdatedCount = progress.charactersUpdated?.length || 0;
	const currentItemsCount = progress.itemsCreated?.length || 0;
	const currentItemsMatchedCount = progress.itemsMatched?.length || 0;
	const currentScenesCount = progress.scenesCreated?.length || 0;
	const currentLocationsMatchedCount = progress.locationsMatched?.length || 0;
	
	const previousMatchedCount = previousProgress?.charactersMatched?.length || 0;
	const previousCreatedCount = previousProgress?.charactersCreated?.length || 0;
	const previousUpdatedCount = previousProgress?.charactersUpdated?.length || 0;
	const previousItemsCount = previousProgress?.itemsCreated?.length || 0;
	const previousItemsMatchedCount = previousProgress?.itemsMatched?.length || 0;
	const previousScenesCount = previousProgress?.scenesCreated?.length || 0;
	const previousLocationsMatchedCount = previousProgress?.locationsMatched?.length || 0;
	
	// Check if data has changed from previous update
	const hasChanges = 
		currentMatchedCount !== previousMatchedCount ||
		currentCreatedCount !== previousCreatedCount ||
		currentUpdatedCount !== previousUpdatedCount ||
		currentItemsCount !== previousItemsCount ||
		currentItemsMatchedCount !== previousItemsMatchedCount ||
		currentScenesCount !== previousScenesCount ||
		currentLocationsMatchedCount !== previousLocationsMatchedCount;
	
	// Check if we have any data to display
	const hasData = 
		currentMatchedCount > 0 ||
		currentCreatedCount > 0 ||
		currentUpdatedCount > 0 ||
		currentItemsCount > 0 ||
		currentItemsMatchedCount > 0 ||
		currentScenesCount > 0 ||
		currentLocationsMatchedCount > 0;
	
	// Display logic:
	// 1. Skip if already displayed (unless forced)
	// 2. Skip if no data to display
	// 3. If forced (final message), display immediately
	// 4. Otherwise, display when data is stable (no changes from previous)
	if ((saveProgressDisplayed && !forceDisplay) || !hasData) {
		return;
	}
	
	// If forced display (final result), show immediately
	if (forceDisplay) {
		saveProgressDisplayed = true;
	} else {
		// If this is the first time we have data, wait for next call to check stability
		// This prevents displaying during incremental accumulation
		if (previousProgress === undefined) {
			return;
		}
		
		// If data is still changing, wait for stability
		if (hasChanges) {
			return;
		}
		
		// Data is stable (no changes from previous), display it
		saveProgressDisplayed = true;
	}
	
	// Build complete lists (not incremental)
	const parts: string[] = [];
	
	// Get all matched character names (from charactersMatched)
	const matchedNames = new Set<string>();
	if (progress.charactersMatched) {
		for (const m of progress.charactersMatched) {
			matchedNames.add(m.name);
		}
	}
	
	// Get all created character names
	const allCreatedNames: string[] = [];
	if (progress.charactersCreated) {
		for (const c of progress.charactersCreated) {
			allCreatedNames.push(c.name);
		}
	}
	
	// Separate matched and unmatched characters
	// matchedChars: characters that matched to series characters
	const matchedChars: string[] = [];
	if (progress.charactersMatched) {
		for (const m of progress.charactersMatched) {
			if (!matchedChars.includes(m.name)) {
				matchedChars.push(m.name);
			}
		}
	}
	
	// unmatchedChars: characters created but not matched to series
	const unmatchedChars: string[] = [];
	if (progress.charactersCreated) {
		for (const c of progress.charactersCreated) {
			if (!matchedNames.has(c.name) && !unmatchedChars.includes(c.name)) {
				unmatchedChars.push(c.name);
			}
		}
	}
	
	// Display matched characters (all names, no truncation)
	if (matchedChars.length > 0) {
		parts.push(`匹配到系列: ${matchedChars.join(', ')}`);
	}
	
	// Display unmatched characters (all names, no truncation)
	// Always show this section to make it clear whether there are unmatched characters
	if (unmatchedChars.length > 0) {
		parts.push(`新建（未匹配）: ${unmatchedChars.join(', ')}`);
	} else if (matchedChars.length > 0 || currentUpdatedCount > 0) {
		// Show "无" if we have other data but no unmatched characters
		parts.push(`新建（未匹配）: 无`);
	}
	
	// Display updated characters (deduplicate by name, separate matched and unmatched)
	if (currentUpdatedCount > 0 && progress.charactersUpdated) {
		const seen = new Set<string>();
		const updatedMatched: string[] = [];
		const updatedUnmatched: string[] = [];
		
		for (const c of progress.charactersUpdated) {
			if (c.name && !seen.has(c.name)) {
				seen.add(c.name);
				if (matchedNames.has(c.name)) {
					updatedMatched.push(c.name);
				} else {
					updatedUnmatched.push(c.name);
				}
			}
		}
		
		// Display updated matched characters
		if (updatedMatched.length > 0) {
			parts.push(`更新已存在（匹配）: ${updatedMatched.join(', ')}`);
		}
		
		// Display updated unmatched characters
		if (updatedUnmatched.length > 0) {
			parts.push(`更新已存在（未匹配）: ${updatedUnmatched.join(', ')}`);
		}
	}
	
	// Display all created items
	if (currentItemsCount > 0 && progress.itemsCreated) {
		const allItemNames = progress.itemsCreated.map(i => i.name);
		parts.push(`items: ${allItemNames.join(', ')}`);
	}
	
	// Display matched items
	if (currentItemsMatchedCount > 0 && progress.itemsMatched) {
		const allItemNames = progress.itemsMatched.map(i => i.name);
		parts.push(`items matched: ${allItemNames.join(', ')}`);
	}
	
	// Display all created scenes
	if (currentScenesCount > 0 && progress.scenesCreated) {
		const allSceneNames = progress.scenesCreated.map(s => s.name);
		parts.push(`scenes: ${allSceneNames.join(', ')}`);
	}
	
	// Display matched locations
	if (currentLocationsMatchedCount > 0 && progress.locationsMatched) {
		const allLocationNames = progress.locationsMatched.map(l => l.name);
		parts.push(`locations matched: ${allLocationNames.join(', ')}`);
	}
	
	if (parts.length > 0) {
		verbose(`💾 Saving:\n  ${parts.join('\n  ')}`);
	}
}

// Track which feedback has been displayed to avoid duplicates (module-level)
// Uses hash of data content to detect changes, not just existence
const displayedFeedback = new Map<string, string>();

// Track if save progress has been displayed (to prevent incremental display)
let saveProgressDisplayed = false;

/**
 * Generate hash for feedback data to detect changes
 */
function getFeedbackHash(data: unknown): string {
	try {
		return JSON.stringify(data);
	} catch {
		return String(data);
	}
}

/**
 * Reset feedback tracking (called when starting a new task)
 */
function resetFeedbackTracking(): void {
	displayedFeedback.clear();
}

/**
 * Check if feedback data has changed since last display
 */
function hasFeedbackChanged(key: string, data: unknown): boolean {
	const currentHash = getFeedbackHash(data);
	const lastHash = displayedFeedback.get(key);
	
	if (!lastHash) {
		// First time seeing this feedback
		return true;
	}
	
	// Check if content has changed
	return currentHash !== lastHash;
}

/**
 * Mark feedback as displayed with current hash
 */
function markFeedbackDisplayed(key: string, data: unknown): void {
	displayedFeedback.set(key, getFeedbackHash(data));
}

/**
 * Display verbose feedback based on progress and metadata
 * Shows all available feedback data, not just for current progress
 * Uses hash-based tracking to detect changes and show updates
 */
function displayVerboseFeedback(metadata: ParsedTaskMetadata, previousMetadata?: ParsedTaskMetadata): void {
	const metrics = metadata.metrics;
	
	// Display all available feedback, regardless of current progress
	// This ensures users see information even if they missed the exact progress point
	
	// Series context: show if available and changed
	if (metadata.seriesContext && hasFeedbackChanged('seriesContext', metadata.seriesContext)) {
		displaySeriesContextFeedback(metadata.seriesContext);
		markFeedbackDisplayed('seriesContext', metadata.seriesContext);
	}

	// Script generation: show if available and changed
	if (metadata.scriptResult && hasFeedbackChanged('scriptResult', metadata.scriptResult)) {
		displayScriptFeedback(metadata.scriptResult, metrics);
		markFeedbackDisplayed('scriptResult', metadata.scriptResult);
	}

	// Beat validation: show if available and changed
	if (metadata.beatValidation && hasFeedbackChanged('beatValidation', metadata.beatValidation)) {
		displayBeatValidationFeedback(metadata.beatValidation, metrics);
		markFeedbackDisplayed('beatValidation', metadata.beatValidation);
	}

	// Parse result: show if available and changed
	if (metadata.parseResult && hasFeedbackChanged('parseResult', metadata.parseResult)) {
		displayParseResultFeedback(metadata.parseResult, metrics);
		markFeedbackDisplayed('parseResult', metadata.parseResult);
	}

	// Action expansion: show if available and changed (can update multiple times during expansion)
	if (metadata.actionExpansion) {
		const expansionKey = 'actionExpansion';
		if (hasFeedbackChanged(expansionKey, metadata.actionExpansion)) {
			// Show incremental changes if we have previous data
			if (previousMetadata?.actionExpansion) {
				displayActionExpansionFeedback(metadata.actionExpansion, metrics, previousMetadata.actionExpansion);
			} else {
				displayActionExpansionFeedback(metadata.actionExpansion, metrics);
			}
			markFeedbackDisplayed(expansionKey, metadata.actionExpansion);
		}
	}

	// Locations: show if available and changed
	if (metadata.locations && hasFeedbackChanged('locations', metadata.locations)) {
		displayLocationsFeedback(metadata.locations);
		markFeedbackDisplayed('locations', metadata.locations);
	}

	// Save progress: show if available
	// If message starts with "已保存", show immediately (final result with business summary)
	// Otherwise, use stability check to avoid showing intermediate steps
	if (metadata.saveProgress) {
		const isFinalMessage = metadata.message?.startsWith("已保存") ?? false;
		
		if (isFinalMessage) {
			// For final message with business summary, display immediately without stability check
			displaySaveProgressFeedback(metadata.saveProgress, undefined, true);
		} else {
			// For intermediate messages, use stability check
			if (previousMetadata?.saveProgress) {
				displaySaveProgressFeedback(metadata.saveProgress, previousMetadata.saveProgress);
			} else {
				displaySaveProgressFeedback(metadata.saveProgress);
			}
		}
		// Only mark as displayed if we actually displayed it (inside displaySaveProgressFeedback)
		// Don't mark here to allow the function to control when to display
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
	
	const parts: string[] = [];
	if (result.sceneCount !== undefined) parts.push(`${result.sceneCount} scenes`);
	if (result.panelCount !== undefined) parts.push(`${result.panelCount} panels`);
	if (result.characters && Array.isArray(result.characters)) {
		const newCount = result.newCharacters ? result.newCharacters.length : 0;
		parts.push(`${result.characters.length} chars${newCount > 0 ? ` (+${newCount})` : ''}`);
	}
	if (result.newScenes && Array.isArray(result.newScenes) && result.newScenes.length > 0) {
		parts.push(`+${result.newScenes.length} scenes`);
	}
	if (result.newItems && Array.isArray(result.newItems) && result.newItems.length > 0) {
		parts.push(`+${result.newItems.length} items`);
	}
	if (result.script?.beats && Array.isArray(result.script.beats)) {
		parts.push(`${result.script.beats.length} beats`);
	}
	
	if (parts.length > 0) {
		verbose(`✓ Result: ${parts.join(', ')}`);
	}
}

/**
 * Display performance metrics
 */
function displayPerformanceMetrics(metrics: ParsedTaskMetadata['metrics']): void {
	if (!metrics?.totalTime) return;
	
	const totalTime = formatTimeMetric(metrics.totalTime);
	if (totalTime) {
		verbose(`⏱️  Total: ${totalTime}`);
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
	// Reset save progress display flag for each parse command
	saveProgressDisplayed = false;
	
	const { detailLevel = "medium", verbose: verboseMode = false, debug = false, clearExisting = true } = options;
	
	// Enable verbose mode if requested (debug implies verbose)
	if (verboseMode || debug) {
		setVerboseMode(true);
	}
	
	// Enable debug mode if requested
	if (debug) {
		setDebugMode(true);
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

		// Direct synchronous processing (no async task)
		if (isVerbose()) {
			verbose(`Starting direct synchronous processing...`);
			if (panelCountRange) {
				verbose(`  - Panel count range: ${panelCountRange.min}-${panelCountRange.max} (sandiao mode)`);
			}
		}

		// Import the sync processing function
		const { processStoryParsingSync } = await import("@/lib/tasks/handlers/story");

		// Track previous metadata for incremental display
		let previousMetadata: ParsedTaskMetadata | undefined = undefined;
		let lastProgressMessage: string | undefined = undefined;
		let lastFeedbackHash: string | undefined = undefined;
		
		// Process directly with progress callbacks
		const result = await processStoryParsingSync(
			episodeId,
			rawText,
			{
				detailLevel,
				narrationPreference,
				targetDuration,
				panelCountRange,
				editingBuffer,
				representationType: episode.representationType,
				clearExisting,
			},
			async (progress, message, feedbackData, metrics) => {
				// Skip displaying progress line if message hasn't changed and we're in verbose mode
				// This prevents repeated "保存到数据库" messages
				const messageChanged = message !== lastProgressMessage;
				lastProgressMessage = message;
				
				// Check if feedback data has actually changed
				const currentFeedbackHash = feedbackData ? JSON.stringify(feedbackData) : '';
				const feedbackChanged = currentFeedbackHash !== lastFeedbackHash;
				lastFeedbackHash = currentFeedbackHash;
				
				// Real-time progress display
				if (isVerbose()) {
					// Only show progress line if message changed or if feedback data actually changed
					if (messageChanged || (feedbackChanged && feedbackData && Object.keys(feedbackData).length > 0)) {
						console.log(`\nProgress: \x1b[33m${progress}%\x1b[0m | ${message}`);
					}
					if (feedbackData) {
						const parsedMetadata: ParsedTaskMetadata = {
							message,
							step: message,
							...feedbackData,
							metrics
						};
						displayVerboseFeedback(parsedMetadata, previousMetadata);
						previousMetadata = parsedMetadata;
					}
				} else {
					// In non-verbose mode, always update the progress line
					process.stdout.write(`\r\x1b[KProgress: \x1b[33m${progress}%\x1b[0m | ${message}`);
				}
			}
		);

		// Display completion
		console.log(); // New line
		console.log("\x1b[32m✓ Parsing completed successfully\x1b[0m");
		
		if (isVerbose()) {
			displayFinalSummary({
				result: {
					sceneCount: result.sceneCount,
					panelCount: result.panelCount,
					characters: result.characters,
					newCharacters: result.newCharacters,
					newScenes: result.newScenes,
					newItems: result.newItems,
					script: result.script
				}
			});
		}
	} catch (error) {
		console.error(
			"ERROR:",
			error instanceof Error ? error.message : String(error),
		);
		process.exitCode = 1;
	} finally {
		await prisma.$disconnect();
		// Explicitly exit to ensure process terminates
		// This is necessary because Prisma connection pool or other async operations
		// might keep the event loop alive
		process.exit(process.exitCode || 0);
	}
}
