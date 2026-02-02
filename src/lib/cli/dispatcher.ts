import { getOptionValue, hasOption } from '@/lib/cli/utils/args';
import { runModelsCommand } from '@/lib/cli/commands/models';
import { runStoryCommand } from '@/lib/cli/commands/story';
import { runParseCommand } from '@/lib/cli/commands/parse';
import { runTimelineCommand } from '@/lib/cli/commands/timeline';
import { runExportCommand } from '@/lib/cli/commands/export';
import { runPanelCommand } from '@/lib/cli/commands/panel';
import { runExtractCommand } from '@/lib/cli/commands/extract';
import { printUsage, printCommandHelp } from '@/lib/cli/utils/help';

export async function dispatchCommand(
    subcommand: string,
    positional: string[],
    options: Set<string>,
    optionValues: Map<string, string>
) {
    // 1. Tool commands that don't always require episodeId first
    if (subcommand === "models") {
        const type = getOptionValue(optionValues, "type");
        const json = hasOption(options, "json");
        const enabled = hasOption(options, "enabled");
        const episodeId = positional[1];
        await runModelsCommand(episodeId, { type, json, enabled });
        return;
    }

    if (subcommand === "extract") {
        const type = positional[1] as any;
        const input = positional[2];
        if (!input) {
            console.error(`ERROR: Input (file path or text) is required for extract ${type}`);
            printCommandHelp("extract", type);
            process.exit(1);
        }
        const json = hasOption(options, "json");
        const output = getOptionValue(optionValues, "output");
        await runExtractCommand(input, { json, output, type });
        return;
    }

    // 2. Commands that require episodeId as the first or second argument
    const episodeId = subcommand === "show" ||
        subcommand === "characters" ||
        subcommand === "scenes" ||
        subcommand === "locations" ||
        subcommand === "items"
        ? positional[2] : positional[1];

    if (!episodeId && subcommand !== "models") {
        console.error(`ERROR: Missing episodeId for command "${subcommand}"`);
        printUsage();
        process.exit(1);
    }

    // Handle 'show' command
    if (subcommand === "show") {
        const showSubcommand = positional[1];
        const { handleShowCommand } = await import('@/lib/cli/commands/showHandler');
        await handleShowCommand(showSubcommand, episodeId, options, optionValues);
        return;
    }

    // Handle resource management commands
    if (["characters", "scenes", "locations", "items"].includes(subcommand)) {
        const resourceSubcommand = positional[1];
        const { handleResourceCommand } = await import('@/lib/cli/commands/resourceHandler');
        await handleResourceCommand(subcommand as any, resourceSubcommand, episodeId, options, optionValues);
        return;
    }

    // Handle other tool commands
    switch (subcommand) {
        case "story":
            await handleStoryCommand(episodeId, options, optionValues);
            break;
        case "parse":
            await handleParseCommand(episodeId, options, optionValues);
            break;
        case "timeline":
        case "episode-timeline":
            await runTimelineCommand(episodeId, {
                dryRun: hasOption(options, "dry-run"),
                model: getOptionValue(optionValues, "model") ?? getOptionValue(optionValues, "timeline-model")
            });
            break;
        case "export":
            await runExportCommand(episodeId);
            break;
        case "panel":
        case "image":
        case "grid":
        case "video":
            await handlePanelExecution(subcommand, episodeId, positional, options, optionValues);
            break;
        default:
            console.error(`ERROR: Unknown command "${subcommand}"`);
            printUsage();
            process.exit(1);
    }
}

async function handleStoryCommand(episodeId: string, options: Set<string>, optionValues: Map<string, string>) {
    const prompt = getOptionValue(optionValues, "prompt");
    if (!prompt) {
        console.error('ERROR: --prompt is required for story command');
        process.exit(1);
    }
    await runStoryCommand(episodeId, {
        prompt,
        genre: getOptionValue(optionValues, "genre"),
        length: getOptionValue(optionValues, "length"),
        representationType: getOptionValue(optionValues, "representation-type"),
        save: !hasOption(options, "no-save"),
        output: getOptionValue(optionValues, "output"),
        json: hasOption(options, "json"),
    });
}

async function handleParseCommand(episodeId: string, options: Set<string>, optionValues: Map<string, string>) {
    const detailLevelStr = getOptionValue(optionValues, "detail-level");
    const detailLevel = (["low", "medium", "high"].includes(detailLevelStr!) ? detailLevelStr : "medium") as any;
    const editingBuffer = parseFloat(getOptionValue(optionValues, "editing-buffer") || "1.0");

    await runParseCommand(episodeId, {
        detailLevel,
        editingBuffer,
        verbose: hasOption(options, "verbose") || hasOption(options, "v"),
        debug: hasOption(options, "debug"),
        clearExisting: !hasOption(options, "keep-existing"),
    });
}

async function handlePanelExecution(subcommand: string, episodeId: string, positional: string[], options: Set<string>, optionValues: Map<string, string>) {
    const indexArg = positional[2];
    if (!indexArg) {
        console.error(`ERROR: Panel index required for command "${subcommand}"`);
        process.exit(1);
    }

    const { runPanelBatch } = await import('@/lib/cli/commands/panelBatch');
    await runPanelBatch(subcommand, episodeId, indexArg, options, optionValues);
}
