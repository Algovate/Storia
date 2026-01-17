import prisma from '@/lib/infra/db';

/**
 * Options for generate reference image commands
 */
export interface GenerateRefsCommandOptions {
    wait?: boolean;
    timeout?: number;
    autoConfirm?: boolean;
}

/**
 * Options for confirm reference image commands (empty for now)
 */
export type ConfirmRefsCommandOptions = Record<string, never>;

/**
 * Wait for async task completion by polling
 */
export async function waitForTaskCompletion(
    taskId: string,
    timeoutSeconds: number,
    taskDescription: string = "Task"
): Promise<void> {
    const startTime = Date.now();
    const timeoutMs = timeoutSeconds * 1000;
    let lastProgress: number | null = null;

    console.log(`Waiting for ${taskDescription}... (Task: ${taskId})`);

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
                    const meta = JSON.parse(task.metadata as string);
                    if (meta.message) stepDescription = meta.message;
                    else if (meta.step) stepDescription = meta.step;
                }
            } catch {
                // Ignore metadata parsing errors
            }

            // Fallback heuristics for image generation
            if (!stepDescription) {
                if (task.progress < 30) stepDescription = 'Generating image...';
                else if (task.progress < 70) stepDescription = 'Processing...';
                else stepDescription = 'Finalizing...';
            }

            process.stdout.write(`\r\x1b[KProgress: \x1b[33m${task.progress}%\x1b[0m | ${stepDescription}`);
            lastProgress = task.progress;
        }

        // Check final status
        if (task.status === "SUCCEEDED") {
            console.log(`\n\x1b[32m✓ ${taskDescription} completed successfully\x1b[0m`);
            return;
        }

        if (task.status === "FAILED") {
            console.log(); // New line
            throw new Error(`${taskDescription} failed: ${task.error || "Unknown error"}`);
        }

        if (task.status === "CANCELLED") {
            console.log();
            throw new Error(`${taskDescription} was cancelled`);
        }

        // Wait before next poll
        await new Promise((resolve) => setTimeout(resolve, 2000));
    }

    throw new Error(
        `${taskDescription} timeout after ${timeoutSeconds} seconds. Task may still be running.`,
    );
}
