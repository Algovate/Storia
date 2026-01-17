import prisma from '@/lib/infra/db';
import { AsyncTaskType } from '@prisma/client';
import type { GenerateRefsCommandOptions } from './tasks';
import { waitForTaskCompletion } from './tasks';

/**
 * Task information for reference image generation
 */
export interface TaskInfo {
    id: string;
    name: string;
    taskId: string;
}

/**
 * Result of processing a task
 */
export interface TaskResult {
    name: string;
    success: boolean;
    error?: string;
}

/**
 * Configuration for generating reference images
 */
export interface GenerateRefsConfig<TResource, TTaskInfo extends TaskInfo> {
    resourceType: string;
    resourceTypePlural: string;
    fetchEpisode: (episodeId: string) => Promise<{
        id: string;
        imageGenModel: string | null;
        aspectRatio: string | null;
        resources: TResource[];
    } | null>;
    filterNeedingRefs: (resources: TResource[]) => TResource[];
    getResourceName: (resource: TResource) => string;
    getResourceDisplay: (resource: TResource, index: number) => string;
    createTaskMetadata: (resource: TResource, episode: { imageGenModel: string | null; aspectRatio: string | null }) => Record<string, unknown>;
    getTaskInfo: (resource: TResource, taskId: string) => TTaskInfo;
    confirmResource: (taskInfo: TTaskInfo) => Promise<void>;
    noResourcesMessage?: string;
}

/**
 * Generic function to generate reference images for resources
 */
export async function generateRefs<TResource, TTaskInfo extends TaskInfo>(
    episodeId: string,
    options: GenerateRefsCommandOptions,
    config: GenerateRefsConfig<TResource, TTaskInfo>
): Promise<void> {
    const { wait = false, timeout = 600, autoConfirm = false } = options;
    const {
        resourceType,
        resourceTypePlural,
        fetchEpisode,
        filterNeedingRefs,
        getResourceDisplay,
        createTaskMetadata,
        getTaskInfo,
        confirmResource,
        noResourcesMessage,
    } = config;

    try {
        // Fetch episode with resources
        const episode = await fetchEpisode(episodeId);

        if (!episode) {
            console.error(`ERROR: Episode not found (ID: ${episodeId})`);
            process.exit(1);
        }

        if (episode.resources.length === 0) {
            console.error(`ERROR: No ${resourceTypePlural} found for episode ${episodeId}`);
            if (noResourcesMessage) {
                console.error(noResourcesMessage);
            }
            process.exit(1);
        }

        // Find resources missing reference images
        const resourcesNeedingRefs = filterNeedingRefs(episode.resources);

        if (resourcesNeedingRefs.length === 0) {
            console.log(`\x1b[32m✓ All ${resourceTypePlural} already have confirmed reference images\x1b[0m`);
            await prisma.$disconnect();
            return;
        }

        console.log(`\n\x1b[36mGenerating Reference Images for Episode [${episodeId}]\x1b[0m`);
        console.log(`Found ${resourcesNeedingRefs.length} ${resourceType}(s) needing reference images:\n`);

        // Display resources that need refs
        for (let index = 0; index < resourcesNeedingRefs.length; index++) {
            const resource = resourcesNeedingRefs[index];
            console.log(`  ${getResourceDisplay(resource, index)}`);
        }
        console.log();

        // Create tasks for each resource
        const tasks: TTaskInfo[] = [];

        for (const resource of resourcesNeedingRefs) {
            const task = await prisma.asyncTask.create({
                data: {
                    episodeId,
                    type: AsyncTaskType.IMAGE_GENERATION,
                    status: "PENDING",
                    metadata: JSON.stringify(createTaskMetadata(resource, episode)),
                },
            });

            tasks.push(getTaskInfo(resource, task.id));
        }

        console.log(`Created ${tasks.length} task(s) for reference image generation.\n`);

        if (wait) {
            // Wait for all tasks to complete
            const results: TaskResult[] = [];

            for (let i = 0; i < tasks.length; i++) {
                const task = tasks[i];
                console.log(`\n[${i + 1}/${tasks.length}] Processing: ${task.name}`);

                try {
                    await waitForTaskCompletion(task.taskId, timeout, `Reference image for ${task.name}`);

                    // If auto-confirm is enabled, confirm the generated image
                    if (autoConfirm) {
                        await confirmResource(task);
                        console.log(`  \x1b[32m✓ Auto-confirmed reference image\x1b[0m`);
                    }

                    results.push({ name: task.name, success: true });
                } catch (error) {
                    const message = error instanceof Error ? error.message : String(error);
                    console.error(`  \x1b[31m✗ Failed: ${message}\x1b[0m`);
                    results.push({ name: task.name, success: false, error: message });
                }
            }

            // Summary
            printSummary(results, resourceTypePlural);
        } else {
            console.log(`Tasks are running in the background.`);
            console.log(`Use --wait flag to wait for completion.`);
            if (autoConfirm) {
                console.log(`\x1b[33mNote: --auto-confirm requires --wait to be effective\x1b[0m`);
            }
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

/**
 * Configuration for confirming reference images
 */
export interface ConfirmRefsConfig<TResource> {
    resourceType: string;
    resourceTypePlural: string;
    fetchEpisode: (episodeId: string) => Promise<{
        resources: TResource[];
    } | null>;
    filterNeedingConfirm: (resources: TResource[]) => TResource[];
    getResourceName: (resource: TResource) => string;
    getResourceDisplay: (resource: TResource, index: number) => string;
    confirmResource: (resource: TResource) => Promise<void>;
}

/**
 * Generic function to confirm reference images for resources
 */
export async function confirmRefs<TResource>(
    episodeId: string,
    config: ConfirmRefsConfig<TResource>
): Promise<void> {
    const {
        resourceTypePlural,
        fetchEpisode,
        filterNeedingConfirm,
        getResourceDisplay,
        confirmResource,
    } = config;

    try {
        // Fetch episode with resources
        const episode = await fetchEpisode(episodeId);

        if (!episode) {
            console.error(`ERROR: Episode not found (ID: ${episodeId})`);
            process.exit(1);
        }

        if (episode.resources.length === 0) {
            console.error(`ERROR: No ${resourceTypePlural} found for episode ${episodeId}`);
            process.exit(1);
        }

        // Find resources with unconfirmed reference images
        const resourcesNeedingConfirm = filterNeedingConfirm(episode.resources);

        if (resourcesNeedingConfirm.length === 0) {
            console.log(`\x1b[32m✓ All ${resourceTypePlural} already have confirmed reference images\x1b[0m`);
            await prisma.$disconnect();
            return;
        }

        console.log(`\n\x1b[36mConfirming Reference Images for Episode [${episodeId}]\x1b[0m`);
        console.log(`Found ${resourcesNeedingConfirm.length} ${resourceTypePlural.slice(0, -1)}(s) with unconfirmed reference images:\n`);

        let confirmedCount = 0;
        const errors: Array<{ name: string; error: string }> = [];

        for (const [index, resource] of resourcesNeedingConfirm.entries()) {
            console.log(`  ${getResourceDisplay(resource, index)}`);

            try {
                await confirmResource(resource);
                console.log(`    \x1b[32m✓ Confirmed reference image\x1b[0m`);
                confirmedCount++;
            } catch (error) {
                const message = error instanceof Error ? error.message : String(error);
                console.error(`    \x1b[31m✗ Failed: ${message}\x1b[0m`);
                errors.push({ name: config.getResourceName(resource), error: message });
            }
        }

        // Summary
        printConfirmSummary(confirmedCount, errors, resourceTypePlural);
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

/**
 * Print summary for generate command
 */
function printSummary(results: TaskResult[], resourceTypePlural: string): void {
    console.log(`\n${"=".repeat(60)}`);
    const successCount = results.filter(r => r.success).length;
    const failCount = results.filter(r => !r.success).length;

    if (failCount === 0) {
        console.log(`\x1b[32m✓ Successfully generated reference images for ${successCount} ${resourceTypePlural}\x1b[0m`);
    } else {
        console.log(`\x1b[33m⚠ Completed: ${successCount} succeeded, ${failCount} failed\x1b[0m`);
        for (const result of results) {
            if (!result.success) {
                console.log(`  \x1b[31m✗ ${result.name}: ${result.error}\x1b[0m`);
            }
        }
        process.exit(1);
    }
}

/**
 * Print summary for confirm command
 */
function printConfirmSummary(confirmedCount: number, errors: Array<{ name: string; error: string }>, resourceTypePlural: string): void {
    console.log(`\n${"=".repeat(60)}`);
    if (errors.length === 0) {
        console.log(`\x1b[32m✓ Successfully confirmed reference images for ${confirmedCount} ${resourceTypePlural}\x1b[0m`);
    } else {
        console.log(`\x1b[33m⚠ Completed: ${confirmedCount} succeeded, ${errors.length} failed\x1b[0m`);
        for (const err of errors) {
            console.log(`  \x1b[31m✗ ${err.name}: ${err.error}\x1b[0m`);
        }
        process.exit(1);
    }
}
