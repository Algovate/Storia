import fs from 'node:fs';
import path from 'node:path';
import prisma from '@/lib/infra/db';
import { formatShotTimeline } from '@/lib/video/shotTimelineFormatter';
import { generatePanelImageAction } from '@/lib/cli/actions/generatePanelImage';
import { generateTimelineAction } from '@/lib/cli/actions/generateTimeline';
import { generateGridAction } from '@/lib/cli/actions/generateGrid';
import { generateVideoAction } from '@/lib/cli/actions/generateVideo';
import type { ShotTimelinePlan } from '@/types/keyframes';
import type { GridLayoutOption } from '@/lib/image/keyframeGrid';
import { getSceneLocationName } from '@/lib/scene/utils';
import {
    printHeader,
    printEpisodeInfo,
    printSection,
    printLegend,
    printDetailedHint,
    outputResult,
    handleNoData
} from '../utils/output';
// Note: logger is imported dynamically to avoid circular dependencies
import { getVideoModelCapabilities } from '@/lib/modelCapabilities/loader';

/**
 * Get user-friendly display name for a video model
 * Maps internal IDs to user-friendly names with provider prefix
 */
function getDisplayModelName(modelName: string): string {
    // If already has provider prefix, return as is
    if (modelName.startsWith('volcengine-') || modelName.startsWith('local-') || 
        modelName.startsWith('gptproto-') || modelName.startsWith('yunwu-')) {
        return modelName;
    }
    
    // Map common internal IDs to user-friendly names
    const displayNameMap: Record<string, string> = {
        'seedance-1-5-pro': 'volcengine-seedance-1-5-pro',
        'seedance-1-0-pro': 'volcengine-seedance-1-0-pro',
        'seedance-pro-fast': 'volcengine-seedance-pro-fast',
        'sora-2': 'sora-2',
    };
    
    return displayNameMap[modelName] || modelName;
}

export interface PanelInfoCommandOptions {
    panelIndices?: number[];
    json?: boolean;
    output?: string;
    detailed?: boolean;
}

export interface PanelCommandOptions {
    panelIndex: number;
    steps: {
        image: boolean;
        timeline: boolean;
        grid: boolean;
        video: boolean;
    };
    forceRegenerate: boolean;
    dryRun: boolean;
    models: {
        image?: string;
        timeline?: string;
        grid?: string;
        video?: string;
    };
    verbose?: boolean;
    debug?: boolean;
    logApiCalls?: boolean;
    prependBlackFrame?: boolean;
    layout?: GridLayoutOption;
    duration?: number;
}

export async function runPanelCommand(episodeId: string, options: PanelCommandOptions) {
    const { panelIndex, steps, forceRegenerate, dryRun, models, verbose = false, logApiCalls = false, prependBlackFrame = false, layout, duration } = options;
    const { verbose: verboseLog } = await import('@/lib/cli/utils/logger');

    if (verbose) {
        verboseLog(`Panel #${panelIndex} | Steps: ${Object.entries(steps).filter(([, v]) => v).map(([k]) => k).join(', ')}`);
        if (dryRun) verboseLog(`Dry Run: enabled`);
        if (forceRegenerate) verboseLog(`Force Regenerate: enabled`);
    }

    // Prepare output directory
    const outputDir = path.resolve(process.cwd(), 'output', 'pipeline');
    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
    }

    // Generate filename components
    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
    const timeStr = now.toTimeString().slice(0, 8).replace(/:/g, '');
    const episodeShort = episodeId.length > 8 ? episodeId.slice(0, 8) : episodeId;

    const filenameParts: string[] = ['pipeline', episodeShort, `p${panelIndex}`];

    // Add models info to filename
    if (models.timeline) {
        const m = models.timeline.replace(/^models\//, '').replace(/-preview$/, '').slice(0, 10);
        filenameParts.push(`m1-${m}`);
    }

    filenameParts.push(`${dateStr}-${timeStr}`);
    const filename = filenameParts.join('_') + '.json';
    const outputFile = path.join(outputDir, filename);

    interface PipelineOutput {
        episodeId: string;
        panelIndex: number;
        timestamp: string;
        steps: {
            step0: unknown;
            step1: unknown;
            step2: unknown;
            step3: unknown;
        };
    }

    const output: PipelineOutput = {
        episodeId,
        panelIndex,
        timestamp: new Date().toISOString(),
        steps: {
            step0: null,
            step1: null,
            step2: null,
            step3: null,
        },
    };

    try {
        if (verbose) verboseLog("Loading panel and episode data...");

        const panel = await prisma.panel.findFirst({
            where: { episodeId, order: panelIndex },
            include: {
                scene: {
                    include: {
                        referenceImage: true,
                        episodeLocation: true,
                        items: true,
                    }
                },
                items: true,
            }
        });

        if (!panel) {
            const error = new Error(`Panel not found (Index: ${panelIndex}, Episode: ${episodeId})`);
            const { error: logError } = await import('@/lib/cli/utils/logger');
            logError(error.message);
            throw error;
        }

        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                characters: {
                    include: {
                        referenceImages: true,
                        seriesCharacter: true,
                    }
                },
                series: true,
            }
        });

        if (!episode) {
            const error = new Error(`Episode not found (ID: ${episodeId})`);
            console.error(`ERROR: ${error.message}`);
            throw error;
        }

        const previousPanel = await prisma.panel.findFirst({
            where: { episodeId, order: { lt: panel.order } },
            orderBy: { order: 'desc' }
        });

        if (verbose) {
            verboseLog("Data loaded");
        }

        // STEP 0: Panel Image
        if (steps.image) {
            output.steps.step0 = await generatePanelImageAction(panel, episode, previousPanel, dryRun, models.image, logApiCalls);
        }

        // STEP 1: Shot Timeline
        let plan: ShotTimelinePlan | null = null;
        let formattedTimeline: string | null = null;

        if (steps.timeline) {
            const result = await generateTimelineAction(panel, previousPanel, dryRun, forceRegenerate, models.timeline);
            output.steps.step1 = result.stepOutput;
            plan = result.plan;
            formattedTimeline = result.formattedTimeline;
        }

        // STEP 2: Grid Image
        if (steps.grid) {
            // Load plan if not already active
            if ((!plan || !plan.phases) && !forceRegenerate) {
                if (panel.shotTimelinePlanJson) {
                    try {
                        plan = JSON.parse(panel.shotTimelinePlanJson) as ShotTimelinePlan;
                        formattedTimeline = panel.shotTimeline || (plan.phases ? formatShotTimeline(plan.phases) : null);
                        if (verbose) {
                            verboseLog(`Loaded plan from database (${plan?.phases?.length || 0} phases)`);
                        }
                    } catch {
                        console.error("Failed to parse stored plan");
                    }
                }
            }

            if (plan?.phases) {
                output.steps.step2 = await generateGridAction(panel, episode, plan, dryRun, models.grid, logApiCalls, prependBlackFrame, layout);
            } else {
                const error = new Error("Cannot run Step 2 (Grid) without a valid plan.");
                console.error(`ERROR: ${error.message}`);
                throw error;
            }
        }

        // STEP 3: Video
        if (steps.video) {
            output.steps.step3 = await generateVideoAction(panel, dryRun, models.video, logApiCalls, duration);
        }

        // Write output
        fs.writeFileSync(outputFile, JSON.stringify(output, null, 2));
        if (verbose) {
            const { verbose: verboseLog } = await import('@/lib/cli/utils/logger');
            verboseLog(`Pipeline log: ${outputFile}`);
        }

    } catch (error) {
        // Only log error message to avoid leaking base64 data
        const errorMessage = error instanceof Error ? error.message : String(error);
        console.error("ERROR:", errorMessage);
        throw error; // Re-throw to allow caller to handle
    } finally {
        await prisma.$disconnect();
    }
}

export async function runPanelInfoCommand(episodeId: string, options: PanelInfoCommandOptions = {}) {
    const { panelIndices, json = false, output, detailed = false } = options;

    if (!json) {
        printHeader('SHOW PANELS', episodeId);
    }

    try {
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId }
        });

        if (!episode) {
            console.error(`ERROR: Episode not found (ID: ${episodeId})`);
            process.exit(1);
        }

        // Determine which panels to show
        const allPanels = await prisma.panel.findMany({
            where: { episodeId },
            include: {
                scene: {
                    include: { episodeLocation: true }
                },
                items: true,
            },
            orderBy: { order: 'asc' },
        });

        if (allPanels.length === 0) {
            handleNoData('panels', 'Run "storia parse" to extract panels.');
            await prisma.$disconnect();
            return;
        }

        // Filter panels if indices specified
        let panelsToShow = allPanels;
        if (panelIndices && panelIndices.length > 0) {
            panelsToShow = allPanels.filter(panel => panelIndices.includes(panel.order));
            if (panelsToShow.length === 0) {
                console.error(`ERROR: No panels found with specified indices: ${panelIndices.join(', ')}`);
                process.exit(1);
            }
        }

        if (!json) {
            let totalPhases = 0;
            allPanels.forEach(p => {
                if (p.shotTimelinePlanJson) {
                    try {
                        const plan = JSON.parse(p.shotTimelinePlanJson);
                        if (Array.isArray(plan)) totalPhases += plan.length;
                        else if (plan.phases && Array.isArray(plan.phases)) totalPhases += plan.phases.length;
                    } catch { }
                }
            });

            const totalDuration = allPanels.reduce((acc, p) => acc + (p.targetVideoDuration || 0), 0);
            const buffer = (episode as any).editingBuffer || 1.0;

            let modelStr = '';
            try {
                if (episode.videoModel) {
                    const caps = getVideoModelCapabilities(episode.videoModel);
                    const durRange = caps.supportedDurations
                        ? `[${caps.supportedDurations.join('/')}s]`
                        : `${caps.minDuration}-${caps.maxDuration}s`;
                    const displayName = getDisplayModelName(episode.videoModel);
                    modelStr = ` | Model: ${displayName} (${durRange})`;
                }
            } catch (e) { }

            const timeStr = `Time: \x1b[33m${totalDuration}s\x1b[0m / ${episode.targetDuration}s`;
            const bufferStr = ` | Buffer: ${buffer}x`;

            const extra = `Phases: ${totalPhases} | ${timeStr}${bufferStr}${modelStr}`;
            printEpisodeInfo(episode.name, allPanels.length, 'panels', extra);
        }

        // Prepare output data
        const outputData = {
            episodeId,
            episodeName: episode.name,
            totalPanels: allPanels.length,
            panels: panelsToShow.map(panel => {
                let keyframes: unknown = null;
                let soundDesignSpec: unknown = null;
                try { keyframes = panel.keyframes ? JSON.parse(panel.keyframes) : null; } catch { }
                try { soundDesignSpec = panel.soundDesignSpec ? JSON.parse(panel.soundDesignSpec) : null; } catch { }

                return {
                    id: panel.id,
                    order: panel.order,
                    status: panel.status,
                    action: panel.action,
                    dialogue: panel.dialogue,
                    emotion: panel.emotion,
                    imageUrl: panel.imageUrl,
                    videoUrl: panel.videoUrl,
                    videoDuration: panel.videoDuration,
                    targetVideoDuration: panel.targetVideoDuration,
                    scene: panel.scene ? {
                        name: panel.scene.name,
                        location: getSceneLocationName(panel.scene)
                    } : null,
                    // ... include other fields as needed for JSON ...
                    shotTimelinePlanJson: panel.shotTimelinePlanJson,
                    charactersOnScreen: panel.charactersOnScreen,
                    items: panel.items
                };
            }),
        };

        outputResult(outputData, {
            json,
            output,
            formatter: () => {
                printSection('PANELS');

                const showSummary = !detailed && (panelIndices?.length !== 1 && panelsToShow.length > 1);

                if (showSummary) {
                    // Header
                    console.log(`\x1b[2mIdx   Dur    Ph   Ch   Action\x1b[0m`);
                    console.log(`\x1b[2m------------------------------------------------------------\x1b[0m`);

                    panelsToShow.forEach(panel => {
                        const duration = panel.targetVideoDuration ? `${panel.targetVideoDuration}s` : '-';

                        let phaseCount = '-';
                        try {
                            if (panel.shotTimelinePlanJson) {
                                const plan = JSON.parse(panel.shotTimelinePlanJson);
                                if (Array.isArray(plan)) phaseCount = plan.length.toString();
                                else if (plan.phases) phaseCount = plan.phases.length.toString();
                            }
                        } catch { }

                        let charCount = '0';
                        try {
                            if (panel.charactersOnScreen) {
                                const chars = JSON.parse(panel.charactersOnScreen);
                                if (Array.isArray(chars)) charCount = chars.length.toString();
                            }
                        } catch { }

                        const actionPreview = panel.action.length > 50
                            ? `${panel.action.substring(0, 50)}...`
                            : panel.action;

                        // Color status: PENDING (dim), COMPLETED (green), ERROR (red)
                        let statusColor = '\x1b[2m'; // Dim
                        const status = panel.status as string;
                        if (status === 'COMPLETED') statusColor = '\x1b[32m'; // Green
                        else if (status === 'ERROR') statusColor = '\x1b[31m'; // Red

                        const idxStr = `#${panel.order}`.padEnd(5);
                        const durStr = duration.padEnd(6);
                        const phStr = phaseCount.padEnd(4);
                        const chStr = charCount.padEnd(4);

                        // Action text
                        console.log(`\x1b[1m${idxStr}\x1b[0m ${durStr} ${phStr} ${chStr} ${statusColor}${actionPreview}\x1b[0m`);
                    });

                    if (!detailed) printDetailedHint();

                } else {
                    // Detailed View (for single panel or --detailed)
                    panelsToShow.forEach((panel, i) => {
                        if (i > 0) console.log(`\n\x1b[2m${'-'.repeat(40)}\x1b[0m\n`);

                        console.log(`\x1b[1mPANEL #${panel.order}\x1b[0m  \x1b[2m(ID: ${panel.id})\x1b[0m`);
                        console.log(`Status: ${panel.status} | Duration: ${panel.targetVideoDuration || '?'}s`);

                        if (panel.scene) {
                            const loc = getSceneLocationName(panel.scene) || 'Unknown Location';
                            console.log(`Scene: #${panel.scene.order + 1} ${panel.scene.name || ''} @ ${loc}`);
                        }

                        console.log(`\n\x1b[36mAction:\x1b[0m ${panel.action}`);
                        if (panel.dialogue) console.log(`\x1b[36mDialogue:\x1b[0m ${panel.dialogue}`);
                        if (panel.emotion) console.log(`\x1b[36mEmotion:\x1b[0m ${panel.emotion}`);

                        // Characters
                        if (panel.charactersOnScreen) {
                            try {
                                const chars = JSON.parse(panel.charactersOnScreen);
                                if (chars.length) console.log(`\x1b[36mCharacters:\x1b[0m ${chars.join(', ')}`);
                            } catch { }
                        }

                        // Media Status
                        const media = [];
                        if (panel.imageUrl) media.push('Image');
                        if (panel.videoUrl) media.push('Video');
                        if (panel.audioUrl) media.push('Audio');
                        if (media.length) console.log(`\n\x1b[36mMedia:\x1b[0m ${media.join(', ')}`);

                        // Formatted Timeline
                        if (panel.shotTimelinePlanJson) {
                            console.log(`\n\x1b[36mShot Timeline:\x1b[0m`);
                            try {
                                const parsed = JSON.parse(panel.shotTimelinePlanJson);
                                const timeline = Array.isArray(parsed) ? parsed : parsed.phases;
                                if (Array.isArray(timeline)) {
                                    timeline.forEach((phase: any, idx: number) => {
                                        const dur = phase.duration || (phase.endTime - phase.startTime) || '?';
                                        const cam = phase.cameraMovement || phase.cameraInfo || 'static';
                                        console.log(`  Phase ${idx + 1} (${dur}s): ${cam} | ${phase.action || ''}`);
                                    });
                                }
                            } catch {
                                console.log('  (Invalid JSON)');
                            }
                        }
                    });
                }
            }
        });

    } catch (error) {
        console.error("ERROR:", error instanceof Error ? error.message : String(error));
        process.exit(1);
    } finally {
        await prisma.$disconnect();
    }
}
