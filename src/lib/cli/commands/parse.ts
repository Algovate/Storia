import { AsyncTaskType } from "@prisma/client";
import prisma from "@/lib/infra/db";

export interface ParseCommandOptions {
	detailLevel?: "low" | "medium" | "high";
	wait?: boolean;
	timeout?: number;
	editingBuffer?: number;
}

/**
 * Wait for async task completion by polling
 */
async function waitForTaskCompletion(
	taskId: string,
	timeoutSeconds: number,
): Promise<void> {
	const startTime = Date.now();
	const timeoutMs = timeoutSeconds * 1000;
	let lastProgress: number | null = null;

	console.log(`Waiting... (Task: ${taskId})`);

	while (Date.now() - startTime < timeoutMs) {
		const task = await prisma.asyncTask.findUnique({
			where: { id: taskId },
			select: {
				status: true,
				progress: true,
				error: true,
				metadata: true
			},
		});

		if (!task) {
			throw new Error(`Task not found: ${taskId}`);
		}

		// Show progress if it changed
		if (task.progress !== null && task.progress !== lastProgress) {
			let stepDescription = '';
			// Try to parse metadata for step info
			try {
				if (task.metadata) {
					const meta = JSON.parse(task.metadata);
					if (meta.message) stepDescription = meta.message;
					else if (meta.step) stepDescription = meta.step;
				}
			} catch (e) { }

			// Fallback heuristics
			if (!stepDescription) {
				if (task.progress < 10) stepDescription = 'Initializing...';
				else if (task.progress < 30) stepDescription = 'Analyzing Script...';
				else if (task.progress < 60) stepDescription = 'Generating Scenes...';
				else if (task.progress < 90) stepDescription = 'Creating Panels...';
				else stepDescription = 'Finalizing...';
			}

			// Move cursor up line and clear (simple animation effect if supported, else just new lines)
			// For safety in this environment, just print new line but formatted nicely
			process.stdout.write(`\r\x1b[KProgress: \x1b[33m${task.progress}%\x1b[0m | ${stepDescription}`);
			lastProgress = task.progress;
		}

		// Check final status
		if (task.status === "SUCCEEDED") {
			console.log("\n\x1b[32m✓ Parsing completed successfully\x1b[0m");
			return;
		}

		if (task.status === "FAILED") {
			console.log(); // New line
			throw new Error(`Parsing failed: ${task.error || "Unknown error"}`);
		}

		if (task.status === "CANCELLED") {
			console.log();
			throw new Error("Parsing was cancelled");
		}

		// Wait before next poll
		await new Promise((resolve) => setTimeout(resolve, 2000));
	}

	throw new Error(
		`Parsing timeout after ${timeoutSeconds} seconds. Task may still be running.`,
	);
}

/**
 * Parse story for an episode
 */
export async function runParseCommand(
	episodeId: string,
	options: ParseCommandOptions = {},
) {
	const { detailLevel = "medium", wait = false, timeout = 600 } = options;

	try {
		// Fetch episode with story
		const episode = await prisma.episode.findUnique({
			where: { id: episodeId },
			include: {
				story: {
					select: {
						rawText: true,
					},
				},
			},
		});

		if (!episode) {
			console.error(`ERROR: Episode not found (ID: ${episodeId})`);
			process.exit(1);
		}

		if (!episode.story?.rawText) {
			console.error(`ERROR: No story text found for episode ${episodeId}`);
			console.error("Please add story text first.");
			process.exit(1);
		}

		const rawText = episode.story.rawText.trim();
		const editingBuffer = options.editingBuffer ?? (episode as any).editingBuffer ?? 1.0;

		if (rawText.length < 10) {
			console.error(
				`ERROR: Story text too short (${rawText.length} characters)`,
			);
			console.error("Story text must be at least 10 characters long.");
			process.exit(1);
		}

		// Determine parameters from episode settings
		const narrationPreference =
			episode.narrationPreference === "auto" ||
				episode.narrationPreference === "low" ||
				episode.narrationPreference === "none"
				? (episode.narrationPreference as "auto" | "low" | "none")
				: "auto";

		const targetDuration = episode.targetDuration || 180;
		const panelCountRange =
			episode.sandiaoMode && episode.representationType === "comic"
				? { min: 9, max: 12 }
				: undefined;

		// Display Task Configuration
		console.log(`\x1b[36mParsing Story for Episode [${episodeId}]\x1b[0m`);
		const configParts = [
			`Detail: \x1b[33m${detailLevel}\x1b[0m`,
			`Target: \x1b[33m${targetDuration}s\x1b[0m`,
			`Input: ${rawText.length} chars`,
			`Narration: ${narrationPreference}`,
			`Buffer: ${editingBuffer}x`
		];
		console.log(configParts.join(' | ') + '\n');

		// Create Async Task
		const task = await prisma.asyncTask.create({
			data: {
				episodeId,
				type: AsyncTaskType.STORY_PARSING,
				status: "PENDING",
				metadata: JSON.stringify({
					rawText,
					detailLevel,
					narrationPreference,
					targetDuration,
					panelCountRange,
					editingBuffer,
				}),
			},
		});

		if (wait) {
			// Wait for task completion
			await waitForTaskCompletion(task.id, timeout);
		} else {
			console.log(`Task [${task.id}] is running in the background.`);
			console.log("Use --wait flag to wait for completion.");
		}
	} catch (error) {
		console.error(
			"ERROR:",
			error instanceof Error ? error.message : String(error),
		);
		process.exit(1);
	} finally {
		await prisma.$disconnect();
	}
}
