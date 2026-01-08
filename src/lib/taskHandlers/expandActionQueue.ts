/**
 * Expand Action Queue Handler - Simplified Version
 * Processes EXPAND_ACTION async tasks by enhancing panel action descriptions using AI
 */

import prisma from "@/lib/db";
import { AsyncTaskStatus } from "@prisma/client";
import { expandPanelAction } from "@/lib/ai/storyEngine";

export async function processExpandActionTask(taskId: string): Promise<void> {
    try {
        // 1. Fetch task with panel and scene context
        const task = await prisma.asyncTask.findUnique({
            where: { id: taskId },
            include: {
                panel: {
                    include: {
                        scene: true,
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
            setting: task.panel.scene?.setting || task.panel.scene?.description || undefined,
        };

        // 4. Call AI to expand action
        const expandedAction = await expandPanelAction(task.panel.action, context);

        // 5. Update panel with expanded action
        await prisma.panel.update({
            where: { id: task.panelId! },
            data: { action: expandedAction }
        });



        // 6. Update task status to SUCCEEDED
        await prisma.asyncTask.update({
            where: { id: taskId },
            data: {
                status: AsyncTaskStatus.SUCCEEDED, // Use enum
                progress: 100,
            }
        });

    } catch (error) {
        console.error(`[expandActionQueue] Error processing task ${taskId}:`, error);

        // Update task status to FAILED
        const errorMessage = error instanceof Error ? error.message : "Unknown error";

        await prisma.asyncTask.update({
            where: { id: taskId },
            data: {
                status: AsyncTaskStatus.FAILED, // Use enum
                error: errorMessage,
            }
        });

        throw error;
    }
}
