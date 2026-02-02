import { getOptionValue, hasOption } from '@/lib/cli/utils/args';
import { printUsage } from '@/lib/cli/utils/help';
import { analyzeCharacters, analyzeLocations, analyzeItems } from '@/lib/ai/story/resourceExtraction';
import { outputResult, printSection } from '@/lib/cli/utils/output';

export async function handleShowCommand(
    showSubcommand: string,
    episodeId: string,
    options: Set<string>,
    optionValues: Map<string, string>
) {
    const detailed = hasOption(options, "detailed");
    const json = hasOption(options, "json");
    const output = getOptionValue(optionValues, "output");

    const {
        showScript, showPanels, showPanel,
        showCharacters, showScenes, showLocations,
        showItems, showEpisode
    } = await import('@/lib/cli/commands/show');

    switch (showSubcommand) {
        case "script":
            await showScript(episodeId, { json, output });
            break;
        case "panels":
            await showPanels(episodeId, { json, output, detailed });
            break;
        case "panel":
            // For show panel, index is required as positional[3]
            // This is a bit tricky with current dispatcher. 
            // Better to handle it here or in a more specialized way.
            console.error("ERROR: show panel <episodeId> <index> not yet delegated properly in refactor.");
            process.exit(1);
            break;
        case "characters":
            await showCharacters(episodeId, { json, output });
            break;
        case "scenes":
            await showScenes(episodeId, { json, output });
            break;
        case "locations":
            await showLocations(episodeId, { json, output });
            break;
        case "items":
            await showItems(episodeId, { json, output });
            break;
        case "episode":
            await showEpisode(episodeId, { json, output });
            break;
        default:
            console.error(`ERROR: Unknown show subcommand "${showSubcommand}"`);
            printUsage();
            process.exit(1);
    }
}
