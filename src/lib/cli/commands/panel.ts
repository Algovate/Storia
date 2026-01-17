import fs from 'node:fs';
import path from 'node:path';
import prisma from '@/lib/infra/db';
import { formatShotTimeline } from '@/lib/video/shotTimelineFormatter';
import { generatePanelImageAction } from '@/lib/cli/actions/generatePanelImage';
import { generateTimelineAction } from '@/lib/cli/actions/generateTimeline';
import { generateGridAction } from '@/lib/cli/actions/generateGrid';
import { generateVideoAction } from '@/lib/cli/actions/generateVideo';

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
    console.log(`Steps to execute: ${Object.entries(steps).filter(([_, v]) => v).map(([k, _]) => k).join(', ')}`);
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

    const output: any = {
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
        let plan: any = null;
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
                        plan = JSON.parse(panel.shotTimelinePlanJson);
                        formattedTimeline = panel.shotTimeline || (plan.phases ? formatShotTimeline(plan.phases) : null);
                        console.log(`✓ Loaded plan from database (${plan?.phases?.length || 0} phases)`);
                    } catch (e) {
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
