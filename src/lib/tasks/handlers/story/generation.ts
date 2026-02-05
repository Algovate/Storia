import prisma from "@/lib/infra/db";
import { logger } from "@/lib/infra/logger";
import type { AsyncTask } from "@prisma/client";
import { emitTaskUpdate, emitTaskComplete } from "@/lib/ws";
import { claimAsyncTask } from "@/lib/tasks/handlers/taskClaim";
import { generateStory, improveStory } from "@/lib/ai/storyEngine";
import { getUserFriendlyError, updateProgress } from "./common";

interface StoryGenerationMetadata {
    type: "create" | "improve";
    prompt: string;
    currentText?: string;
    genre?: string;
    length?: string;
    representationType?: string;
    result?: string;
}

/**
 * Handle Story Generation Task
 */
export async function handleStoryGenerationTask(task: AsyncTask) {
    if (task.status !== "PENDING" && task.status !== "RUNNING") return null;
    if (!(await claimAsyncTask(task))) return null;

    try {
        // 1. Mark Running
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: "RUNNING", progress: 10 }
        });

        emitTaskUpdate({
            taskId: task.id,
            episodeId: task.episodeId,
            status: "RUNNING",
            progress: 10
        });

        const metadata = JSON.parse(task.metadata || "{}") as StoryGenerationMetadata;
        const { type, prompt, currentText, genre, length, representationType } = metadata;

        await updateProgress(task, 25, "准备生成故事");

        let result = "";

        if (type === "create") {
            result = await generateStory(prompt, { genre, length, representationType });
        } else if (type === "improve") {
            if (!currentText) throw new Error("Current text is required for improvement");
            result = await improveStory(currentText, prompt);
        } else {
            throw new Error("Invalid generation type");
        }

        await updateProgress(task, 75, "整理生成结果");

        const completionMetadata = { ...metadata, result };

        // Save result to Story if successful
        if (result) {
            try {
                // Find story associated with episode
                const story = await prisma.story.findFirst({
                    where: { episodeId: task.episodeId }
                });

                if (story) {
                    await prisma.story.update({
                        where: { id: story.id },
                        data: { rawText: result }
                    });
                } else {
                    // Create story if not exists
                    await prisma.story.create({
                        data: {
                            episodeId: task.episodeId,
                            rawText: result
                        }
                    });
                }
            } catch (dbError) {
                logger.error("[StoryTask] Failed to save result to DB:", dbError as Error);
                // Don't fail the task if save fails, user still gets result in metadata
            }
        }

        // 2. Mark Succeeded
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: "SUCCEEDED",
                progress: 100,
                metadata: JSON.stringify(completionMetadata),
            }
        });

        emitTaskComplete({
            taskId: task.id,
            episodeId: task.episodeId,
            status: "SUCCEEDED",
            progress: 100,
            metadata: { result }
        });

        return { taskId: task.id, status: "SUCCEEDED", updated: true };

    } catch (error) {
        logger.error(`[StoryTask] Generation failed for task ${task.id}:`, error as Error);
        const errorMessage = getUserFriendlyError(error);

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: "FAILED",
                error: errorMessage,
            }
        });

        emitTaskComplete({
            taskId: task.id,
            episodeId: task.episodeId,
            status: "FAILED",
            error: errorMessage
        });

        return { taskId: task.id, status: "FAILED", updated: true, error: errorMessage };
    }
}
