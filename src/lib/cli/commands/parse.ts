import prisma from "@/lib/infra/db";
import { setVerboseMode, setDebugMode, verbose, isVerbose, isDebug } from "@/lib/cli/utils/logger";
import { EPISODE_DEFAULTS } from "@/lib/schemas/episodeSchemas";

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
	beatPanelMappingValidation?: {
		isValid?: boolean;
		issuesCount?: number;
		issues?: string[];
	};
	parseResult?: {
		characters?: Array<{ name?: string; storyRole?: string }>;
		items?: Array<{ name?: string; type?: string }>;
		scenes?: Array<{ name?: string; panels?: unknown[] }>;
		shotTimeline?: {
			panelsWithTimeline?: number;
			totalPanels?: number;
			totalPhases?: number;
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
		scenesMatched?: Array<{ name: string; seriesName: string; method: string }>;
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
			totalPhases?: number;
			averagePhases?: number;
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
	if (ctx.characters !== undefined) parts.push(`${ctx.characters} 角色`);
	if (ctx.locations !== undefined) parts.push(`${ctx.locations} 地点`);
	if (ctx.items !== undefined) parts.push(`${ctx.items} 道具`);
	
	if (parts.length > 0) {
		verbose(`📊 系列上下文: ${parts.join(', ')}`);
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
	verbose(`📝 剧本: ${script.beats.length} 个节拍${timeStr}`);
	
	// Show all beats with titles (完整显示)
	if (script.beats.length > 0) {
		const beatTitles = script.beats.map(b => `"${b.title || b.id || 'Untitled'}"`).join(', ');
		verbose(`  ${beatTitles}`);
	}
}

/**
 * Display beat validation feedback (35-40%)
 */
function displayBeatValidationFeedback(
	validation: ParsedTaskMetadata['beatValidation']
): void {
	if (!validation?.total) return;
	
	const passed = validation.passed || 0;
	const failed = validation.failed || 0;
	if (failed > 0) {
		verbose(`✓ 验证: ${passed}/${validation.total} 通过, ${failed} 失败`);
	} else {
		verbose(`✓ 验证: ${passed}/${validation.total} 通过`);
	}
}

/**
 * Display beat-panel mapping validation feedback (45%)
 */
function displayBeatPanelMappingValidationFeedback(
	validation: ParsedTaskMetadata['beatPanelMappingValidation']
): void {
	// metrics parameter removed as it's not used
	if (!validation) return;
	
	const isValid = validation.isValid ?? false;
	const issuesCount = validation.issuesCount || 0;
	const issues = validation.issues || [];
	
	if (isValid) {
		verbose(`✓ 映射: 有效`);
	} else if (issuesCount > 0) {
		verbose(`✓ 映射: 发现 ${issuesCount} 个问题`);
		// Display all issues in verbose mode
		if (issues.length > 0) {
			issues.forEach((issue, index) => {
				verbose(`  ${index + 1}. ${issue}`);
			});
		}
	} else {
		verbose(`✓ 映射: 验证完成`);
	}
}

/**
 * Format shot timeline information as a string
 * @param shotTimeline - Shot timeline statistics
 * @param coverageLabel - Label for coverage (default: "时间线")
 * @returns Formatted string or null if no data
 */
function formatShotTimelineInfo(
	shotTimeline: {
		totalPhases?: number;
		averagePhases?: number;
		coverage?: number;
	} | undefined,
	coverageLabel: string = "时间线"
): string | null {
	if (!shotTimeline) return null;
	
	const timelineParts: string[] = [];
	
	// 显示总阶段数
	if (shotTimeline.totalPhases !== undefined && shotTimeline.totalPhases > 0) {
		timelineParts.push(`${shotTimeline.totalPhases} 阶段`);
	}
	
	// 显示平均阶段数
	if (shotTimeline.averagePhases !== undefined && shotTimeline.averagePhases > 0) {
		timelineParts.push(`平均 ${shotTimeline.averagePhases.toFixed(1)} 阶段/分镜`);
	}
	
	// 显示覆盖率
	if (shotTimeline.coverage !== undefined && shotTimeline.coverage > 0) {
		timelineParts.push(`${(shotTimeline.coverage * 100).toFixed(0)}% ${coverageLabel}`);
	}
	
	return timelineParts.length > 0 ? timelineParts.join(', ') : null;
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
		parts.push(`${parse.characters.length} 角色`);
	}
	
	if (parse.items && Array.isArray(parse.items)) {
		parts.push(`${parse.items.length} 道具`);
	}
	
	if (parse.scenes && Array.isArray(parse.scenes)) {
		const totalPanels = parse.scenes.reduce((sum, s) => sum + (Array.isArray(s.panels) ? s.panels.length : 0), 0);
		parts.push(`${parse.scenes.length} 场景, ${totalPanels} 分镜`);
	}
	
	const timelineInfo = formatShotTimelineInfo(parse.shotTimeline, "时间线");
	if (timelineInfo) {
		parts.push(timelineInfo);
	}
	
	const parseTime = formatTimeMetric(metrics?.parseStoryTime);
	const timeStr = parseTime ? ` (${parseTime})` : '';
	
	if (parts.length > 0) {
		verbose(`🔍 解析: ${parts.join(', ')}${timeStr}`);
	}
	
	// Note: Detailed names are shown in save progress feedback, so we skip them here to avoid redundancy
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
			if (processedDelta > 0) parts.push(`${expansion.processed || 0}/${expansion.total} 已处理 (+${processedDelta})`);
			if (expandedDelta > 0) parts.push(`${expansion.expanded || 0} 已扩展 (+${expandedDelta})`);
			if (parts.length > 0) {
				verbose(`⚡ 扩展: ${parts.join(', ')}`);
			}
			return;
		}
		// No changes, don't show anything
		return;
	}
	
	// Show summary for initial state (only once)
	const parts: string[] = [];
	parts.push(`${expansion.expanded || 0}/${expansion.total} 已扩展`);
	if (expansion.failed && expansion.failed > 0) {
		parts.push(`${expansion.failed} 失败`);
	}
	
	const time = formatTimeMetric(metrics?.actionExpansionTime);
	if (time) {
		parts.push(time);
	}
	
	verbose(`⚡ 扩展: ${parts.join(', ')}`);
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
		verbose(`📍 地点: ${locationNames} ... +${uniqueLocations.length - 5} more`);
	} else {
		verbose(`📍 地点: ${locationNames}`);
	}
}

/**
 * Extract matched names from a matched array
 */
function extractMatchedNames<T extends { name: string }>(
	matched: T[] | undefined
): Set<string> {
	const names = new Set<string>();
	if (matched) {
		for (const m of matched) {
			names.add(m.name);
		}
	}
	return names;
}

/**
 * Separate created items into matched and unmatched based on matched names
 */
function separateMatchedAndUnmatched<T extends { name: string }>(
	created: T[] | undefined,
	matchedNames: Set<string>
): { matched: string[]; unmatched: string[] } {
	const matched: string[] = [];
	const unmatched: string[] = [];
	
	if (created) {
		for (const item of created) {
			if (matchedNames.has(item.name)) {
				if (!matched.includes(item.name)) {
					matched.push(item.name);
				}
			} else {
				if (!unmatched.includes(item.name)) {
					unmatched.push(item.name);
				}
			}
		}
	}
	
	return { matched, unmatched };
}

/**
 * Display matched and unmatched items with category label in compact format
 */
function displayCategoryMatchedUnmatched(
	parts: string[],
	category: string,
	matched: string[],
	unmatched: string[]
): void {
	const matchedStr = matched.length > 0 ? `匹配到系列: ${matched.join(', ')}` : '';
	const unmatchedStr = unmatched.length > 0 
		? `新建（未匹配）: ${unmatched.join(', ')}` 
		: (matched.length > 0 ? `新建（未匹配）: 无` : '');
	
	if (matchedStr || unmatchedStr) {
		const partsList: string[] = [];
		if (matchedStr) partsList.push(matchedStr);
		if (unmatchedStr) partsList.push(unmatchedStr);
		parts.push(`${category}: ${partsList.join(' | ')}`);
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
	
	// Characters: extract matched names and separate created characters
	const matchedCharNames = extractMatchedNames(progress.charactersMatched);
	const { matched: matchedChars, unmatched: unmatchedChars } = 
		separateMatchedAndUnmatched(progress.charactersCreated, matchedCharNames);
	
	// For characters, also include names from charactersMatched that might not be in charactersCreated
	if (progress.charactersMatched) {
		for (const m of progress.charactersMatched) {
			if (!matchedChars.includes(m.name)) {
				matchedChars.push(m.name);
			}
		}
	}
	
	// Display characters with category label
	displayCategoryMatchedUnmatched(parts, '角色', matchedChars, unmatchedChars);
	
	// Display updated characters (deduplicate by name, separate matched and unmatched)
	if (currentUpdatedCount > 0 && progress.charactersUpdated) {
		const seen = new Set<string>();
		const updatedMatched: string[] = [];
		const updatedUnmatched: string[] = [];
		
		for (const c of progress.charactersUpdated) {
			if (c.name && !seen.has(c.name)) {
				seen.add(c.name);
				if (matchedCharNames.has(c.name)) {
					updatedMatched.push(c.name);
				} else {
					updatedUnmatched.push(c.name);
				}
			}
		}
		
		// Display updated characters with category label
		if (updatedMatched.length > 0 || updatedUnmatched.length > 0) {
			const updatedParts: string[] = [];
			if (updatedMatched.length > 0) {
				updatedParts.push(`更新已存在（匹配）: ${updatedMatched.join(', ')}`);
			}
			if (updatedUnmatched.length > 0) {
				updatedParts.push(`更新已存在（未匹配）: ${updatedUnmatched.join(', ')}`);
			}
			parts.push(`角色: ${updatedParts.join(' | ')}`);
		}
	}
	
	// Items: extract matched names and separate created items
	const matchedItemNames = extractMatchedNames(progress.itemsMatched);
	const { matched: matchedItems, unmatched: unmatchedItems } = 
		separateMatchedAndUnmatched(progress.itemsCreated, matchedItemNames);
	
	// Display items with category label
	displayCategoryMatchedUnmatched(parts, '道具', matchedItems, unmatchedItems);
	
	// Scenes: display scenes separately (scenes don't match to series, only locations do)
	// Scenes are episode-specific, so no need for "matched" or "unmatched" labels
	if (currentScenesCount > 0 && progress.scenesCreated) {
		const allSceneNames = progress.scenesCreated.map(s => s.name);
		parts.push(`场景: ${allSceneNames.join(', ')}`);
	}
	
	// Display matched locations with category label (统一中文格式)
	// Show series location names (not original setting names) for matched locations
	if (currentLocationsMatchedCount > 0 && progress.locationsMatched) {
		const matchedLocationNames = progress.locationsMatched.map(l => l.seriesName);
		displayCategoryMatchedUnmatched(parts, '地点', matchedLocationNames, []);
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
		displayBeatValidationFeedback(metadata.beatValidation);
		markFeedbackDisplayed('beatValidation', metadata.beatValidation);
	}

	// Beat-panel mapping validation: show if available and changed
	if (metadata.beatPanelMappingValidation && hasFeedbackChanged('beatPanelMappingValidation', metadata.beatPanelMappingValidation)) {
		displayBeatPanelMappingValidationFeedback(metadata.beatPanelMappingValidation);
		markFeedbackDisplayed('beatPanelMappingValidation', metadata.beatPanelMappingValidation);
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

	// Locations: removed separate display - locations are shown in saveProgress with match information
	// displayLocationsFeedback shows episode locations, while saveProgress.locationsMatched shows matched series locations
	// We only show the matched locations in saveProgress to avoid confusion and duplication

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
 * Only shows key summary to avoid redundancy with save progress feedback
 */
function displayFinalResultSummary(
	result: ParsedTaskMetadata['result'],
	saveProgress?: ParsedTaskMetadata['saveProgress']
): void {
	if (!result) return;
	
	const parts: string[] = [];
	
	// Only show counts that are meaningful as final summary
	// Detailed breakdown is already shown in save progress feedback
	if (result.sceneCount !== undefined) parts.push(`${result.sceneCount} 场景`);
	if (result.panelCount !== undefined) parts.push(`${result.panelCount} 分镜`);
	if (result.characters && Array.isArray(result.characters)) {
		parts.push(`${result.characters.length} 角色`);
	}
	
	// Calculate total items and locations count from saveProgress if available
	if (saveProgress) {
		const matchedItemNames = new Set(saveProgress.itemsMatched?.map(m => m.name) || []);
		const createdItemNames = new Set(saveProgress.itemsCreated?.map(i => i.name) || []);
		const allItemNames = new Set([...matchedItemNames, ...createdItemNames]);
		const itemCount = allItemNames.size;
		if (itemCount > 0) {
			parts.push(`${itemCount} 道具`);
		}
		
		// Calculate total locations count (matched locations)
		const matchedLocationNames = new Set(saveProgress.locationsMatched?.map(l => l.name) || []);
		const locationCount = matchedLocationNames.size;
		if (locationCount > 0) {
			parts.push(`${locationCount} 地点`);
		}
	}
	
	// Only show new items that can be promoted to series (these are unique to final summary)
	// Note: Scenes don't match to series, only locations do, so we don't show "new scenes"
	// if (result.newScenes && Array.isArray(result.newScenes) && result.newScenes.length > 0) {
	//     parts.push(`+${result.newScenes.length} 新场景`);
	// }
	if (result.newItems && Array.isArray(result.newItems) && result.newItems.length > 0) {
		parts.push(`+${result.newItems.length} 新道具`);
	}
	if (result.script?.beats && Array.isArray(result.script.beats)) {
		parts.push(`${result.script.beats.length} 节拍`);
	}
	
	// Display shot timeline information if available
	const timelineInfo = formatShotTimelineInfo(result.shotTimeline, "覆盖率");
	if (timelineInfo) {
		parts.push(timelineInfo);
	}
	
	if (parts.length > 0) {
		verbose(`✓ 结果: ${parts.join(', ')}`);
	}
}

/**
 * Display performance metrics
 */
function displayPerformanceMetrics(metrics: ParsedTaskMetadata['metrics']): void {
	if (!metrics?.totalTime) return;
	
	const totalTime = formatTimeMetric(metrics.totalTime);
	if (totalTime) {
		verbose(`⏱️  总计: ${totalTime}`);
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

		const targetDuration = episode.targetDuration || EPISODE_DEFAULTS.targetDuration;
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
			verbose(`开始直接同步处理...`);
			if (panelCountRange) {
				verbose(`  - 分镜数量范围: ${panelCountRange.min}-${panelCountRange.max} (三调模式)`);
			}
		}

		// Import the sync processing function
		const { processStoryParsingSync } = await import("@/lib/tasks/handlers/story");

		// Track previous metadata for incremental display
		let previousMetadata: ParsedTaskMetadata | undefined = undefined;
		let lastProgressMessage: string | undefined = undefined;
		let finalSaveProgress: ParsedTaskMetadata['saveProgress'] | undefined = undefined;
		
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
				// Track progress and message to avoid duplicate displays
				const messageChanged = message !== lastProgressMessage;
				
				// Real-time progress display
				if (isVerbose()) {
					// Only show progress line if message actually changed
					// This prevents duplicate progress lines when only feedback data changes
					if (messageChanged) {
						console.log(`\nProgress: \x1b[33m${progress}%\x1b[0m | ${message}`);
						lastProgressMessage = message;
					}
					
					// Always process feedback data for display
					if (feedbackData) {
						const parsedMetadata: ParsedTaskMetadata = {
							message,
							step: message,
							...feedbackData,
							metrics
						};
						displayVerboseFeedback(parsedMetadata, previousMetadata);
						previousMetadata = parsedMetadata;
						// Track saveProgress for final summary
						if (parsedMetadata.saveProgress) {
							finalSaveProgress = parsedMetadata.saveProgress;
						}
					}
				} else {
					// In non-verbose mode, always update the progress line
					process.stdout.write(`\r\x1b[KProgress: \x1b[33m${progress}%\x1b[0m | ${message}`);
					lastProgressMessage = message;
				}
			}
		);

		// Display completion
		console.log(); // New line
		console.log("\x1b[32m✓ Parsing completed successfully\x1b[0m");
		
		if (isVerbose()) {
			displayFinalResultSummary(
				{
					sceneCount: result.sceneCount,
					panelCount: result.panelCount,
					characters: result.characters,
					newCharacters: result.newCharacters,
					newScenes: result.newScenes,
					newItems: result.newItems,
					script: result.script,
					shotTimeline: result.shotTimeline
				},
				finalSaveProgress
			);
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
