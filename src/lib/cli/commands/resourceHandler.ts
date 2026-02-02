import { getOptionValue, hasOption, parseLayoutOption, parseIndexExpression } from '@/lib/cli/utils/args';
import { runPanelCommand } from '@/lib/cli/commands/panel';
import { printUsage } from '@/lib/cli/utils/help';

export async function handleResourceCommand(
    subcommand: 'characters' | 'scenes' | 'locations' | 'items',
    resourceSubcommand: string,
    episodeId: string,
    options: Set<string>,
    optionValues: Map<string, string>
) {
    // Import commands
    const handlers: Record<string, any> = {
        characters: () => import('./characters'),
        scenes: () => import('./scenes'),
        locations: () => import('./locations'),
        items: () => import('./items'),
    };

    const { runGenerateRefsCommand, runConfirmRefsCommand } = await handlers[subcommand]();

    if (resourceSubcommand === "generate") {
        const wait = hasOption(options, "wait");
        const timeoutStr = getOptionValue(optionValues, "timeout");
        const timeout = timeoutStr ? parseInt(timeoutStr, 10) : 600;
        const autoConfirm = hasOption(options, "auto-confirm");

        if (Number.isNaN(timeout) || timeout <= 0) {
            console.error(`ERROR: Invalid timeout value: ${timeoutStr}`);
            console.error("Timeout must be a positive number of seconds.");
            process.exit(1);
        }

        await runGenerateRefsCommand(episodeId, {
            wait,
            timeout,
            autoConfirm,
        });
    } else if (resourceSubcommand === "confirm") {
        await runConfirmRefsCommand(episodeId, {});
    } else {
        console.error(`ERROR: Unknown ${subcommand} subcommand "${resourceSubcommand}"\n`);
        console.error(`Available subcommands: generate, confirm\n`);
        printUsage();
        process.exit(1);
    }
}
