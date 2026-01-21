/**
 * Expand Action Queue Handler - Simplified Version
 * Processes EXPAND_ACTION async tasks by enhancing panel action descriptions using AI
 */

import prisma from "@/lib/infra/db";
import { AsyncTaskStatus } from "@prisma/client";
import { expandPanelAction } from "@/lib/ai/storyEngine";
import { emitTaskComplete } from "@/lib/ws";
import { getSceneLocationSetting } from "@/lib/scene/utils";

export async function processExpandActionTask(taskId: string): Promise<string> {
    try {
        // 1. Fetch task with panel and scene context
        const task = await prisma.asyncTask.findUnique({
            where: { id: taskId },
            include: {
                panel: {
                    include: {
                        scene: {
                            include: {
                                episodeLocation: true, // Include episodeLocation to access setting
                            }
                        }
                    }
                }
            }
        });

        if (!task || !task.panel) {
            throw new Error("Task or Panel not found");
        }

        // 2. Update task status to RUNNING
        await prisma.asyncTask.update({
            where: { id: taskId },
            data: {
                status: AsyncTaskStatus.RUNNING, // Use enum
                progress: 0,
            }
        });

        // 3. Prepare context for AI
        let characters: string[] = [];
        try {
            if (task.panel.charactersOnScreen) {
                characters = JSON.parse(task.panel.charactersOnScreen);
            }
        } catch {
            characters = [];
        }

        const context = {
            characters,
            dialogue: task.panel.dialogue || undefined,
            setting: getSceneLocationSetting(task.panel.scene) || task.panel.scene?.description || undefined,
        };

        // 4. Call AI to expand action
        const expandedAction = await expandPanelAction(task.panel.action, context);

        const metadata = JSON.stringify({ action: expandedAction });

        // 5. Update panel with expanded action
        await prisma.panel.update({
            where: { id: task.panelId! },
            data: { action: expandedAction }
        });



        // 6. Update task status to SUCCEEDED with metadata
        await prisma.asyncTask.update({
            where: { id: taskId },
            data: {
                status: AsyncTaskStatus.SUCCEEDED,
                progress: 100,
                metadata,
            }
        });

        // Emit socket event for real-time frontend update
        await emitTaskComplete({
            taskId,
            episodeId: task.episodeId,
            panelId: task.panelId,
            status: AsyncTaskStatus.SUCCEEDED,
            metadata,
        });

        return expandedAction;

    } catch (error) {
        console.error(`[expandActionQueue] Error processing task ${taskId}:`, error);

        // Update task status to FAILED
        const errorMessage = error instanceof Error ? error.message : "Unknown error";

        // Re-fetch task to get episodeId for socket event if possible (optimize: use cached if available from step 1)
        // But if error happened before step 1, we can't emit. 
        // We'll trust that most errors happen after step 1.

        await prisma.asyncTask.update({
            where: { id: taskId },
            data: {
                status: AsyncTaskStatus.FAILED,
                error: errorMessage,
            }
        });

        // Try to fetch episodeId if we didn't get it yet, or just skip emit if we can't
        try {
            const failedTask = await prisma.asyncTask.findUnique({ where: { id: taskId } });
            if (failedTask) {
                await emitTaskComplete({
                    taskId,
                    episodeId: failedTask.episodeId,
                    panelId: failedTask.panelId,
                    status: AsyncTaskStatus.FAILED,
                    error: errorMessage,
                });
            }
        } catch (ignored) {
            // Ignore emit errors during error handling
        }

        throw error;
    }
}
