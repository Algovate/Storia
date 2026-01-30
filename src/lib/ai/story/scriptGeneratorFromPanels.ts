import type { Panel, Scene } from "@/types/episode";

/**
 * Options for generating script from panels
 */
export interface GenerateScriptFromPanelsOptions {
    /** Whether to group panels by scene */
    groupByScene?: boolean;
    /** Whether to include scene information */
    includeSceneInfo?: boolean;
    /** Whether to include camera information */
    includeCameraInfo?: boolean;
    /** Whether to include duration information */
    includeDuration?: boolean;
    /** Whether to include shot timeline information */
    includeShotTimeline?: boolean;
}

/**
 * Generate a formatted script from panels and scenes
 * This creates a real script (not a summary) with all panel details
 * 
 * @param panels - Array of panels (should be ordered by order field)
 * @param scenes - Array of scenes (optional, for grouping)
 * @param options - Generation options
 * @returns Formatted script text
 */
export function generateScriptFromPanels(
    panels: Panel[] | Array<Partial<Panel>>,
    scenes?: Scene[] | Array<Partial<Scene>>,
    options: GenerateScriptFromPanelsOptions = {}
): string {
    const {
        groupByScene = true,
        includeSceneInfo = true,
        includeCameraInfo = true,
        includeDuration = true,
        includeShotTimeline = false,
    } = options;

    // Sort panels by order (handle partial panels)
    const sortedPanels = [...panels].sort((a, b) => (a.order || 0) - (b.order || 0));

    // Create scene map if scenes provided
    const sceneMap = new Map<string, Scene | Partial<Scene>>();
    if (scenes) {
        scenes.forEach(scene => {
            if (scene.id) {
                sceneMap.set(scene.id, scene);
            }
        });
    }

    // Group panels by scene if requested
    if (groupByScene && scenes && scenes.length > 0) {
        const scriptLines: string[] = [];

        // Sort scenes by order (handle partial scenes)
        const sortedScenes = [...scenes].filter(s => s.id && s.order !== undefined).sort((a, b) => (a.order || 0) - (b.order || 0));

        for (const scene of sortedScenes) {
            // Get panels for this scene
            const scenePanels = sortedPanels.filter(p => p.sceneId === scene.id);

            if (scenePanels.length === 0) continue;

            // Scene header
            if (includeSceneInfo) {
                scriptLines.push(`\n${"=".repeat(60)}`);
                scriptLines.push(`场景 ${scene.order}: ${scene.name || `场景 ${scene.order}`}`);
                if (scene.description) {
                    scriptLines.push(`描述: ${scene.description}`);
                }
                if (scene.mood) {
                    scriptLines.push(`氛围: ${scene.mood}`);
                }
                // Note: setting field was removed from Scene model, location info is now in EpisodeLocation
                scriptLines.push(`${"=".repeat(60)}\n`);
            }

            // Panels for this scene
            for (const panel of scenePanels) {
                if (panel.id && panel.order !== undefined) {
                    scriptLines.push(formatPanel(panel as Panel, {
                        includeCameraInfo,
                        includeDuration,
                        includeShotTimeline,
                    }));
                }
            }
        }

        return scriptLines.join('\n');
    } else {
        // Simple sequential format without scene grouping
        return sortedPanels
            .filter(panel => panel.id && panel.order !== undefined)
            .map(panel => formatPanel(panel as Panel, {
                includeCameraInfo,
                includeDuration,
                includeShotTimeline,
            }))
            .join('\n\n');
    }
}

/**
 * Format a single panel as script text
 */
function formatPanel(
    panel: Panel,
    options: {
        includeCameraInfo: boolean;
        includeDuration: boolean;
        includeShotTimeline: boolean;
    }
): string {
    const lines: string[] = [];

    lines.push(`分镜 ${panel.order}`);
    lines.push(`动作: ${panel.action}`);

    if (panel.dialogue) {
        lines.push(`对白: ${panel.dialogue}`);
    }

    if (panel.narration) {
        lines.push(`旁白: ${panel.narration}`);
    }

    if (panel.emotion) {
        lines.push(`情绪: ${panel.emotion}`);
    }

    if (options.includeCameraInfo) {
        const cameraParts: string[] = [];
        if (panel.cameraType) {
            cameraParts.push(`景别: ${panel.cameraType}`);
        }
        if (panel.cameraAngle) {
            cameraParts.push(`机位: ${panel.cameraAngle}`);
        }
        if (panel.cameraMotion) {
            cameraParts.push(`运动: ${panel.cameraMotion}`);
        }
        if (cameraParts.length > 0) {
            lines.push(`镜头: ${cameraParts.join(' / ')}`);
        }
    }

    if (options.includeDuration) {
        const duration = panel.targetVideoDuration || panel.videoDuration;
        if (duration) {
            lines.push(`时长: ${duration} 秒`);
        }
    }

    if (panel.charactersOnScreen) {
        try {
            const chars = typeof panel.charactersOnScreen === 'string'
                ? JSON.parse(panel.charactersOnScreen)
                : panel.charactersOnScreen;
            if (Array.isArray(chars) && chars.length > 0) {
                lines.push(`角色: ${chars.join(', ')}`);
            }
        } catch {
            // Ignore parse errors
        }
    }

    if (options.includeShotTimeline && panel.shotTimeline) {
        lines.push(...formatShotTimeline(panel.shotTimeline));
    }

    return lines.join('\n');
}

/**
 * Helper to format shot timeline data
 */
function formatShotTimeline(timelineData: unknown): string[] {
    const lines: string[] = [];
    try {
        // Handle both stringified JSON and direct object
        let timeline = timelineData;
        if (typeof timeline === 'string') {
            try {
                timeline = JSON.parse(timeline);
            } catch {
                // If parse fails, treat as raw string description
            }
        }

        if (Array.isArray(timeline) && timeline.length > 0) {
            lines.push(`\n  [Shot Timeline]`);
            timeline.forEach((phase, index) => {
                const duration = phase.duration || 0;
                const action = phase.action || "";
                const camera = phase.cameraMovement || "";

                lines.push(`  - Phase ${index + 1} (${duration}s): ${action} ${camera ? `[${camera}]` : ''}`);
            });
            lines.push(""); // Add empty line after timeline
        } else if (typeof timeline === 'string' && timeline.trim().length > 0) {
            // Handle raw string format (legacy or alternative format)
            lines.push(`\n  [Shot Timeline]`);
            // Split by newlines and indent
            const timelineLines = timeline.trim().split('\n');
            timelineLines.forEach(line => {
                if (line.trim()) {
                    lines.push(`  ${line.trim()}`);
                }
            });
            lines.push("");
        }
    } catch (e) {
        // Ignore errors
    }
    return lines;
}
