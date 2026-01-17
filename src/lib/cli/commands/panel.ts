import fs from 'node:fs';
import path from 'node:path';
import prisma from '@/lib/infra/db';
import { formatShotTimeline } from '@/lib/video/shotTimelineFormatter';
import { generatePanelImageAction } from '@/lib/cli/actions/generatePanelImage';
import { generateTimelineAction } from '@/lib/cli/actions/generateTimeline';
import { generateGridAction } from '@/lib/cli/actions/generateGrid';
import { generateVideoAction } from '@/lib/cli/actions/generateVideo';
import type { ShotTimelinePlan } from '@/types/keyframes';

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
}

export async function runPanelCommand(episodeId: string, options: PanelCommandOptions) {
    const { panelIndex, steps, forceRegenerate, dryRun, models } = options;

    console.log(`Episode: ${episodeId}, Panel Index: ${panelIndex}`);
    console.log(`Steps to execute: ${Object.entries(steps).filter(([, v]) => v).map(([k]) => k).join(', ')}`);
    console.log(`Dry Run: ${dryRun}`);
    if (forceRegenerate) console.log(`Force Regenerate: enabled`);
    console.log();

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
        console.log("Loading panel and episode data...");

        const panel = await prisma.panel.findFirst({
            where: { episodeId, order: panelIndex },
            include: {
                scene: {
                    include: {
                        episodeLocation: true,
                        items: true,
                    }
                },
                items: true,
            }
        });

        if (!panel) {
            const error = new Error(`Panel not found (Index: ${panelIndex}, Episode: ${episodeId})`);
            console.error(`ERROR: ${error.message}`);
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

        console.log("✓ Data loaded\n");

        // STEP 0: Panel Image
        if (steps.image) {
            output.steps.step0 = await generatePanelImageAction(panel, episode, previousPanel, dryRun, models.image);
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
                        console.log(`✓ Loaded plan from database (${plan?.phases?.length || 0} phases)`);
                    } catch {
                        console.error("Failed to parse stored plan");
                    }
                }
            }

            if (plan?.phases) {
                output.steps.step2 = await generateGridAction(panel, episode, plan, dryRun, models.grid);
            } else {
                const error = new Error("Cannot run Step 2 (Grid) without a valid plan.");
                console.error(`ERROR: ${error.message}`);
                throw error;
            }
        }

        // STEP 3: Video
        if (steps.video) {
            output.steps.step3 = await generateVideoAction(panel, dryRun, models.video);
        }

        // Write output
        fs.writeFileSync(outputFile, JSON.stringify(output, null, 2));
        console.log(`\n✓ Pipeline log saved to: ${outputFile}`);

    } catch (error) {
        console.error("ERROR:", error);
        throw error; // Re-throw to allow caller to handle
    } finally {
        await prisma.$disconnect();
    }
}

export async function runPanelInfoCommand(episodeId: string, options: PanelInfoCommandOptions = {}) {
    const { panelIndices, json = false, output, detailed = false } = options;

    console.log("=== SHOW PANEL INFO ===");
    console.log(`Episode: ${episodeId}\n`);

    try {
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            select: {
                id: true,
                name: true,
            }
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
                    include: {
                        episodeLocation: true,
                    }
                },
                items: true,
            },
            orderBy: { order: 'asc' },
        });

        if (allPanels.length === 0) {
            console.error(`ERROR: No panels found for episode ${episodeId}`);
            process.exit(1);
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

        // Prepare output data
        const outputData = {
            episodeId,
            episodeName: episode.name,
            totalPanels: allPanels.length,
            panels: panelsToShow.map(panel => {
                let keyframes: unknown = null;
                let soundDesignSpec: unknown = null;

                if (panel.keyframes) {
                    try {
                        keyframes = JSON.parse(panel.keyframes);
                    } catch { /* ignore */ }
                }

                if (panel.soundDesignSpec) {
                    try {
                        soundDesignSpec = JSON.parse(panel.soundDesignSpec);
                    } catch { /* ignore */ }
                }

                return {
                    id: panel.id,
                    order: panel.order,
                    status: panel.status,
                    action: panel.action,
                    dialogue: panel.dialogue,
                    emotion: panel.emotion,
                    rhythmTag: panel.rhythmTag,
                    cameraType: panel.cameraType,
                    cameraAngle: panel.cameraAngle,
                    cameraMotion: panel.cameraMotion,
                    transitionType: panel.transitionType,
                    imageUrl: panel.imageUrl,
                    imagePrompt: panel.imagePrompt,
                    videoUrl: panel.videoUrl,
                    videoDuration: panel.videoDuration,
                    targetVideoDuration: panel.targetVideoDuration,
                    shotTimeline: panel.shotTimeline,
                    shotReason: panel.shotReason,
                    audioUrl: panel.audioUrl,
                    narration: panel.narration,
                    timeOfDay: panel.timeOfDay,
                    focalLength: panel.focalLength,
                    depthOfField: panel.depthOfField,
                    keyframes,
                    soundDesignSpec,
                    scene: panel.scene ? {
                        id: panel.scene.id,
                        name: panel.scene.name,
                        description: panel.scene.description,
                        location: panel.scene.episodeLocation ? {
                            name: panel.scene.episodeLocation.name,
                            setting: panel.scene.episodeLocation.setting,
                        } : null,
                    } : null,
                    items: panel.items.map(item => ({
                        id: item.id,
                        name: item.name,
                        description: item.description,
                    })),
                    charactersOnScreen: panel.charactersOnScreen,
                    evidenceRefs: panel.evidenceRefs,
                    evidenceNote: panel.evidenceNote,
                };
            }),
        };

        // Output in JSON format
        if (json) {
            const jsonOutput = JSON.stringify(outputData, null, 2);
            if (output) {
                const outputDir = path.dirname(output);
                if (!fs.existsSync(outputDir)) {
                    fs.mkdirSync(outputDir, { recursive: true });
                }
                fs.writeFileSync(output, jsonOutput, 'utf-8');
                console.log(`Panel data saved to: ${output}`);
            } else {
                console.log(jsonOutput);
            }
        } else {
            // Human-readable format
            console.log(`Episode: ${episode.name}`);
            console.log(`Episode ID: ${episodeId}`);
            console.log(`Total panels: ${allPanels.length}`);
            console.log(`Showing: ${panelsToShow.length} panel(s)`);
            console.log();

            // Show summary list if multiple panels or no indices specified
            if (!panelIndices || panelIndices.length > 1 || panelsToShow.length > 1) {
                console.log(`=== PANEL SUMMARY ===`);
                console.log(`Idx  Dur   Ph  Ch  It  Status     Action`);
                console.log(`----------------------------------------------------------------`);
                panelsToShow.forEach(panel => {
                    const duration = panel.targetVideoDuration ? `${panel.targetVideoDuration}s` : '-';

                    let phaseCount = '-';
                    if (panel.shotTimelinePlanJson) {
                        try {
                            const plan = JSON.parse(panel.shotTimelinePlanJson);
                            // Handle both array format and {phases: [...]} object format
                            if (Array.isArray(plan)) {
                                phaseCount = plan.length.toString();
                            } else if (plan.phases && Array.isArray(plan.phases)) {
                                phaseCount = plan.phases.length.toString();
                            } else if (typeof plan.phaseCount === 'number') {
                                phaseCount = plan.phaseCount.toString();
                            }
                        } catch { }
                    }

                    let charCount = '0';
                    if (panel.charactersOnScreen) {
                        try {
                            const chars = JSON.parse(panel.charactersOnScreen);
                            if (Array.isArray(chars)) charCount = chars.length.toString();
                        } catch { }
                    }

                    const itemCount = panel.items.length.toString();

                    const actionPreview = panel.action.length > 40
                        ? `${panel.action.substring(0, 40)}...`
                        : panel.action;

                    // Format: Idx Dur Ph Ch It Status Action
                    const idxStr = panel.order.toString().padEnd(4);
                    const durStr = duration.padEnd(5);
                    const phStr = phaseCount.padEnd(3);
                    const chStr = charCount.padEnd(3);
                    const itStr = itemCount.padEnd(3);
                    const statusStr = `[${panel.status}]`.padEnd(10);

                    console.log(`${idxStr} ${durStr} ${phStr} ${chStr} ${itStr} ${statusStr} ${actionPreview}`);
                });
                console.log();

                if (!detailed && panelsToShow.length > 1) {
                    console.log("Use specific index (e.g., 0) or --detailed flag to show full details.");
                } else {
                    console.log();
                }
            }

            // Show detailed info for each panel
            if (detailed || panelIndices || panelsToShow.length === 1) {
                panelsToShow.forEach((panel, idx) => {
                    if (idx > 0) {
                        console.log('\n' + '='.repeat(60) + '\n');
                    }

                    console.log(`=== PANEL #${panel.order} ===`);
                    console.log(`ID: ${panel.id}`);
                    console.log(`Status: ${panel.status}`);
                    console.log();

                    // Basic info
                    console.log(`--- Basic Info ---`);
                    console.log(`Estimated Duration: ${panel.targetVideoDuration ? panel.targetVideoDuration + 's' : 'Not set'}`);
                    console.log(`Action: ${panel.action}`);
                    if (panel.dialogue) console.log(`Dialogue: ${panel.dialogue}`);
                    if (panel.emotion) console.log(`Emotion: ${panel.emotion}`);
                    if (panel.rhythmTag) console.log(`Rhythm: ${panel.rhythmTag}`);
                    if (panel.shotReason) console.log(`Shot Reason: ${panel.shotReason}`);
                    console.log();

                    // Scene
                    if (panel.scene) {
                        console.log(`--- Scene ---`);
                        console.log(`Scene: ${panel.scene.name}`);
                        if (panel.scene.description) console.log(`Description: ${panel.scene.description}`);
                        if (panel.scene.episodeLocation) {
                            console.log(`Location: ${panel.scene.episodeLocation.name}`);
                            if (panel.scene.episodeLocation.setting) console.log(`Setting: ${panel.scene.episodeLocation.setting}`);
                        }
                        console.log();
                    }

                    // Characters & Items
                    console.log(`--- Content ---`);
                    if (panel.charactersOnScreen) {
                        try {
                            const chars = JSON.parse(panel.charactersOnScreen);
                            console.log(`Characters (${chars.length}): ${chars.join(', ')}`);
                        } catch {
                            console.log(`Characters: ${panel.charactersOnScreen}`);
                        }
                    } else {
                        console.log(`Characters: None`);
                    }

                    if (panel.items && panel.items.length > 0) {
                        console.log(`Items (${panel.items.length}): ${panel.items.map(i => i.name).join(', ')}`);
                    } else {
                        console.log(`Items: None`);
                    }
                    console.log();

                    // Visual/Camera
                    if (panel.cameraType || panel.cameraAngle || panel.imageUrl) {
                        console.log(`--- Visual ---`);
                        if (panel.cameraType) console.log(`Camera Type: ${panel.cameraType}`);
                        if (panel.cameraAngle) console.log(`Camera Angle: ${panel.cameraAngle}`);
                        if (panel.cameraMotion) console.log(`Camera Motion: ${panel.cameraMotion}`);
                        if (panel.imageUrl) console.log(`Image URL: ${panel.imageUrl}`);
                        console.log();
                    }

                    // Video & Timeline
                    console.log(`--- Shot Timeline ---`);
                    if (panel.shotTimelinePlanJson) {
                        try {
                            const parsed = JSON.parse(panel.shotTimelinePlanJson);
                            // Handle both array and {phases: [...]} object format
                            const timeline = Array.isArray(parsed) ? parsed : parsed.phases;

                            if (Array.isArray(timeline)) {
                                console.log(`Total Phases: ${timeline.length}`);
                                timeline.forEach((phase: unknown, i: number) => {
                                    const p = phase as { duration?: number; endTime?: number; startTime?: number; cameraMovement?: string; cameraInfo?: string; action?: string };
                                    const duration = p.duration ?? (p.endTime !== undefined && p.startTime !== undefined ? p.endTime - p.startTime : '?');
                                    const camera = p.cameraMovement || p.cameraInfo || 'static';
                                    console.log(`  [Phase ${i + 1}] ${duration}s | ${camera} | ${p.action || ''}`);
                                });
                            }
                        } catch {
                            console.log(`(Raw JSON): ${panel.shotTimelinePlanJson}`);
                        }
                    } else if (panel.shotTimeline) {
                        console.log(panel.shotTimeline);
                    } else {
                        console.log("No timeline data.");
                    }
                    console.log();

                    // Audio
                    if (panel.audioUrl || panel.narration) {
                        console.log(`--- Audio ---`);
                        if (panel.audioUrl) console.log(`Audio URL: ${panel.audioUrl}`);
                        if (panel.narration) console.log(`Narration: ${panel.narration}`);
                        console.log();
                    }
                });
            }

            // Save to file if output is specified
            if (output) {
                const outputDir = path.dirname(output);
                if (!fs.existsSync(outputDir)) {
                    fs.mkdirSync(outputDir, { recursive: true });
                }
                fs.writeFileSync(output, JSON.stringify(outputData, null, 2), 'utf-8');
                console.log(`\nPanel data saved to: ${output}`);
            }
        }

    } catch (error) {
        console.error("ERROR:", error);
        process.exit(1);
    } finally {
        await prisma.$disconnect();
    }
}
