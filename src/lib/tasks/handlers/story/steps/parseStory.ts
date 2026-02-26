
import { parseStory } from "@/lib/ai/storyEngine";
import { withTimeout, type ParseMetrics } from "../common";
import type { RepresentationType } from "@/lib/style/profiles";

/**
 * Options for parsing story with AI
 */
export interface ParseStoryOptions {
    /** Raw story text to parse */
    rawText: string;
    /** Narration density preference */
    narrationPreference: "auto" | "low" | "none";
    /** Video mode: dialogue or narrative */
    videoMode?: "dialogue" | "narrative" | undefined;
    /** Target duration in seconds */
    targetDuration: number;
    /** Optional panel count constraints */
    panelCountRange?: { min: number; max: number };
    /** Visual representation type */
    representationType?: RepresentationType;
    /** Series context for consistency */
    seriesContext?: any;
    /** Story summary for context */
    storySummary?: string;
    /** Editing buffer multiplier */
    editingBuffer: number;
}

/**
 * Result from story parsing operation
 */
export interface ParseStoryResult {
    /** Parsed scene and panel data */
    parsedData: any;
    /** Shot timeline statistics if available */
    shotTimelineStats?: {
        panelsWithTimeline: number;
        totalPanels: number;
        totalPhases: number;
        averagePhases: number;
        coverage: number;
    };
}

/**
 * Parse story text into structured scenes and panels with timeout protection
 * @param options - Story parsing configuration
 * @param onProgress - Optional progress callback
 * @param metrics - Performance metrics object to populate
 * @returns Parsed story data with optional timeline statistics
 * @throws Error if parsing times out (10 minutes)
 */
export async function parseStoryWithTimeout(
    options: ParseStoryOptions,
    onProgress?: (progress: number, message: string, feedbackData?: Record<string, unknown>, metrics?: ParseMetrics) => void | Promise<void>,
    metrics: ParseMetrics = {}
): Promise<ParseStoryResult> {
    const {
        rawText, narrationPreference, videoMode, targetDuration, panelCountRange,
        representationType, seriesContext, storySummary, editingBuffer
    } = options;

    if (onProgress) {
        await onProgress(40, "解析故事", undefined, metrics);
    }
    const parseStartTime = Date.now();
    const parseTimeout = 600000; // 10 minutes

    const parsedData = await withTimeout(
        parseStory(rawText, {
            narrationPreference,
            videoMode,
            targetDuration,
            panelCountRange,
            representationType,
            seriesContext,
            storySummary,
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
                dialogueSpeakerName?: string;
                charactersOnScreen?: string[];
                evidenceRefs?: Array<{ id?: string; content?: string } | string>;
                startFrame?: { description?: string; timeOfDay?: string; focalLength?: string; depthOfField?: string };
            }>;
            setting?: string;
            evidenceRefs?: Array<{ id?: string; content?: string } | string>;
        }>;
    } | null | undefined;

    if (!typedParsedData || !Array.isArray(typedParsedData.characters) || !Array.isArray(typedParsedData.scenes)) {
        throw new Error("Failed to parse story data: invalid or incomplete response");
    }

    return { parsedData: typedParsedData, shotTimelineStats };
}
