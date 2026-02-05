
import { StoryService } from "@/lib/episode/services/storyService";
import { withTimeout, type ParseMetrics } from "../common";
import type { ScriptResult } from "@/types/script";

// Helper for accumulating save progress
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

// Helper for detecting operation message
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

export interface SaveStoryOptions {
    episodeId: string;
    rawText: string;
    parsedData: any;
    narrationPreference: any;
    scriptResult: ScriptResult | null;
    editingBuffer: number;
    clearExisting?: boolean;
}

export async function saveStoryToDb(
    options: SaveStoryOptions,
    onProgress?: (progress: number, message: string, feedbackData?: Record<string, unknown>, metrics?: ParseMetrics) => void | Promise<void>,
    metrics: ParseMetrics = {}
) {
    const {
        episodeId, rawText, parsedData, narrationPreference,
        scriptResult, editingBuffer, clearExisting
    } = options;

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
            clearExisting ?? true
        ),
        saveTimeout,
        "保存到数据库超时（3分钟）"
    );

    metrics.saveToDbTime = Date.now() - saveStartTime;

    if (!result) {
        throw new Error("保存故事失败：未返回结果");
    }

    // Send final save progress state after save is complete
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

    return result;
}
