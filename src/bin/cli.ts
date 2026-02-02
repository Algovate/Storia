import { setupSystemProxy, setupGlobalAgent } from '@/lib/cli/proxy';
import { parseArguments } from '@/lib/cli/utils/args';
import { printUsage, printCommandHelp } from '@/lib/cli/utils/help';
import { dispatchCommand } from '@/lib/cli/dispatcher';

async function main() {
	// Setup system proxies if needed
	setupSystemProxy();
	await setupGlobalAgent();

	const args = process.argv.slice(2);
	const { positional, options, optionValues } = parseArguments(args);

	const isHelpRequest = options.has("help") || options.has("h");
	const isHelpCommand = positional[0] === "help";

	if (isHelpRequest || isHelpCommand || positional.length === 0) {
		if (isHelpCommand) {
			// Format: storia help <command> [subcommand]
			if (positional.length > 1) {
				const command = positional[1];
				const subcommand = positional.length > 2 ? positional[2] : undefined;
				printCommandHelp(command, subcommand);
			} else {
				printUsage();
			}
			process.exit(0);
		} else if (isHelpRequest && positional.length > 0) {
			// Format: storia <command> [subcommand] --help
			const command = positional[0];
			const subcommand = positional.length > 1 ? positional[1] : undefined;
			printCommandHelp(command, subcommand);
			process.exit(0);
		} else {
			// Format: storia --help or storia (no args)
			printUsage();
			process.exit(positional.length === 0 ? 1 : 0);
		}
	}

	const subcommand = positional[0];

	try {
		await dispatchCommand(subcommand, positional, options, optionValues);
	} catch (error) {
		console.error(
			"FATAL ERROR:",
			error instanceof Error ? error.message : String(error),
		);
		if (error instanceof Error && error.stack) {
			console.error(error.stack);
		}
		process.exit(1);
	}
}

// Global cleanup on exit
process.on('SIGINT', () => {
	console.log('\n\x1b[33mOperation cancelled by user\x1b[0m');
	process.exit(0);
});

main().catch((err) => {
	console.error("Unhandle rejection in main:", err);
	process.exit(1);
});
