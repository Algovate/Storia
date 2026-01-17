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

	console.log(`\nWaiting for task completion (timeout: ${timeoutSeconds}s)...`);
	console.log(`Task ID: ${taskId}\n`);

	while (Date.now() - startTime < timeoutMs) {
		const task = await prisma.asyncTask.findUnique({
			where: { id: taskId },
			select: {
				status: true,
				progress: true,
				error: true,
			},
		});

		if (!task) {
			throw new Error(`Task not found: ${taskId}`);
		}

		// Show progress if it changed
		if (task.progress !== null && task.progress !== lastProgress) {
			console.log(`Progress: ${task.progress}%`);
			lastProgress = task.progress;
		}

		// Check final status
		if (task.status === "SUCCEEDED") {
			console.log("\n✓ Story parsing completed successfully");
			return;
		}

		if (task.status === "FAILED") {
			throw new Error(`Parsing failed: ${task.error || "Unknown error"}`);
		}

		if (task.status === "CANCELLED") {
			throw new Error("Parsing was cancelled");
		}

		// Wait before next poll
		await new Promise((resolve) => setTimeout(resolve, 5000));
	}

	throw new Error(
		`Parsing timeout after ${timeoutSeconds} seconds. Task may still be running in the background.`,
	);
}

/**
 * Parse story for an episode
 */
export async function runParseCommand(
	episodeId: string,
	options: ParseCommandOptions = {},
) {
	const { detailLevel = "medium", wait = false, timeout = 600, editingBuffer = 1.0 } = options;

	console.log("=== PARSE STORY ===");
	console.log(`Episode: ${episodeId}`);
	console.log(`Detail Level: ${detailLevel}`);
	if (editingBuffer !== 1.0) {
		console.log(`Editing Buffer: ${editingBuffer}x (generating ${Math.round(editingBuffer * 100)}% extra material)`);
	}
	console.log();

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

		// Create Async Task
		console.log("Creating parsing task...");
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

		console.log(`✓ Parsing task created: ${task.id}`);

		if (wait) {
			// Wait for task completion
			await waitForTaskCompletion(task.id, timeout);
		} else {
			console.log("\nTask is running in the background.");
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
