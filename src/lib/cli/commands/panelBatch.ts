import { getOptionValue, hasOption, parseLayoutOption, parseIndexExpression } from '../utils/args';
import { runPanelCommand } from './panel';

export async function runPanelBatch(
    subcommand: string,
    episodeId: string,
    indexArg: string,
    options: Set<string>,
    optionValues: Map<string, string>
) {
    // Get panel count from database to resolve slices
    const prisma = (await import("@/lib/infra/db")).default;
    const panelCount = await prisma.panel.count({
        where: { episodeId },
    });

    if (panelCount === 0) {
        console.error(`ERROR: No panels found for episode ${episodeId}`);
        await prisma.$disconnect();
        process.exit(1);
    }

    // Parse index expression
    let panelIndices: number[];
    try {
        panelIndices = parseIndexExpression(indexArg, panelCount);
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.error(`ERROR: Invalid index expression "${indexArg}": ${message}`);
        await prisma.$disconnect();
        process.exit(1);
    }

    // Import logger
    const { info, success, error: logError, progress: progressLog, setVerboseMode, setDebugMode } = await import('@/lib/cli/utils/logger');
    const verbose = hasOption(options, 'verbose') || hasOption(options, 'v');
    const debug = hasOption(options, 'debug');
    setVerboseMode(verbose);
    setDebugMode(debug);

    const logApiCalls = hasOption(options, 'log-api-calls');
    const dryRun = hasOption(options, 'dry-run');
    const forceRegenerate = hasOption(options, 'force') || hasOption(options, 'regenerate');
    const stepArg = getOptionValue(optionValues, "step");

    const genericModelArg = getOptionValue(optionValues, "model");
    const models = {
        image: getOptionValue(optionValues, "image-model") ?? genericModelArg,
        timeline: getOptionValue(optionValues, "timeline-model") ?? genericModelArg,
        grid: getOptionValue(optionValues, "grid-model") ?? genericModelArg,
        video: getOptionValue(optionValues, "video-model") ?? genericModelArg,
    };

    const isPanelCmd = subcommand === "panel";
    const isImageCmd = subcommand === "image";
    const isGridCmd = subcommand === "grid";
    const isVideoCmd = subcommand === "video";

    const steps = {
        image: isImageCmd || (isPanelCmd && (stepArg === "image" || stepArg === "0" || !stepArg || stepArg === "all")),
        timeline: isPanelCmd && (stepArg === "timeline" || stepArg === "1" || !stepArg || stepArg === "all"),
        grid: isGridCmd || (isPanelCmd && (stepArg === "grid" || stepArg === "2" || !stepArg || stepArg === "all")),
        video: isVideoCmd || (isPanelCmd && (stepArg === "video" || stepArg === "3" || !stepArg || stepArg === "all")),
    };

    // Auto-include dependencies with --force logic
    if (forceRegenerate) {
        if (steps.grid && !steps.timeline) steps.timeline = true;
        if (steps.video && !steps.timeline) steps.timeline = true;
        if (steps.video && !steps.grid) steps.grid = true;
    }

    const prependBlackFrame = (isGridCmd || (isPanelCmd && steps.grid)) && hasOption(options, "prepend-black-frame");
    const gridLayout = (isGridCmd || (isPanelCmd && steps.grid)) ? parseLayoutOption(optionValues) : undefined;
    const duration = (isVideoCmd || (isPanelCmd && steps.video)) ? parseFloat(getOptionValue(optionValues, "duration") || "") : undefined;

    let successCount = 0;
    const failedIndices: number[] = [];

    for (let i = 0; i < panelIndices.length; i++) {
        const panelIndex = panelIndices[i];
        progressLog(i + 1, panelIndices.length, `Panel #${panelIndex}`);

        try {
            await runPanelCommand(episodeId, {
                panelIndex,
                steps,
                forceRegenerate,
                dryRun,
                models,
                verbose,
                debug,
                logApiCalls,
                prependBlackFrame,
                layout: gridLayout,
                duration,
            });
            successCount++;
        } catch (error) {
            logError(`Panel #${panelIndex}: ${error instanceof Error ? error.message : String(error)}`);
            failedIndices.push(panelIndex);
        }
    }

    if (failedIndices.length === 0) {
        success(`Completed processing ${successCount} panel(s)`);
    } else {
        const { warn } = await import('@/lib/cli/utils/logger');
        warn(`Completed: ${successCount} succeeded, ${failedIndices.length} failed`);
    }

    await prisma.$disconnect();
}
