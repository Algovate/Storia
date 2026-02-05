
import { parseStory } from "@/lib/ai/storyEngine";
import { withTimeout, type ParseMetrics } from "../common";
import type { RepresentationType } from "@/lib/style/profiles";

export interface ParseStoryOptions {
    rawText: string;
    narrationPreference: "auto" | "low" | "none";
    targetDuration: number;
    panelCountRange?: { min: number; max: number };
    representationType?: RepresentationType;
    seriesContext?: any;
    storySummary?: string;
    editingBuffer: number;
}

export interface ParseStoryResult {
    parsedData: any;
    shotTimelineStats?: {
        panelsWithTimeline: number;
        totalPanels: number;
        totalPhases: number;
        averagePhases: number;
        coverage: number;
    };
}

export async function parseStoryWithTimeout(
    options: ParseStoryOptions,
    onProgress?: (progress: number, message: string, feedbackData?: Record<string, unknown>, metrics?: ParseMetrics) => void | Promise<void>,
    metrics: ParseMetrics = {}
): Promise<ParseStoryResult> {
    const {
        rawText, narrationPreference, targetDuration, panelCountRange,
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
