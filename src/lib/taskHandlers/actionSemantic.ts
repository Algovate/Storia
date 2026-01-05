import prisma from "@/lib/db";
import { AsyncTask, AsyncTaskStatus } from "@prisma/client";
import { analyzeActionSemantic } from "@/lib/actionPlanner";
import { isActionComicStyle } from "@/lib/styleProfiles";
import { emitTaskComplete } from "@/lib/socket";
import { claimAsyncTask } from "@/lib/taskHandlers/taskClaim";

export async function handleActionSemanticTask(task: AsyncTask) {
    if (task.status !== AsyncTaskStatus.PENDING && task.status !== AsyncTaskStatus.RUNNING) {
        return null;
    }
    if (!(await claimAsyncTask(task))) return null;

    if (task.status === AsyncTaskStatus.PENDING) {
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: AsyncTaskStatus.RUNNING, progress: 0 },
        });
    }

    let metadata: { panelId?: string; action?: string } = {};
    try {
        metadata = task.metadata ? JSON.parse(task.metadata) : {};
    } catch {
        metadata = {};
    }

    const panelId = metadata.panelId || task.panelId || undefined;

    if (!panelId) {
        const errorMsg = "Missing panelId for action semantic task";
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: AsyncTaskStatus.FAILED, error: errorMsg, progress: 100 },
        });
        emitTaskComplete({
            taskId: task.id,
            projectId: task.projectId,
            panelId: null,
            status: AsyncTaskStatus.FAILED,
            error: errorMsg,
            progress: 100,
        });
        return { taskId: task.id, status: AsyncTaskStatus.FAILED, updated: true, error: errorMsg };
    }

    try {
        const panel = await prisma.panel.findUnique({
            where: { id: panelId },
            include: { project: true },
        });

        if (!panel || panel.projectId !== task.projectId) {
            throw new Error("Panel not found");
        }

        const isActionStyle = isActionComicStyle(
            (panel.project as { representationType: string }).representationType as any,
            (panel.project as { stylePreset?: string | null }).stylePreset
        );
        if (!isActionStyle) {
            throw new Error("Action semantic is only available for Action Comic preset");
        }

        const actionSemantic = await analyzeActionSemantic(metadata.action || panel.action, (panel.project as { stylePreset?: string | null }).stylePreset);
        if (!actionSemantic) {
            throw new Error("Failed to analyze action semantic");
        }

        await prisma.panel.update({
            where: { id: panelId },
            data: { actionSemantic: JSON.stringify(actionSemantic) },
        });

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: AsyncTaskStatus.SUCCEEDED, progress: 100 },
        });

        emitTaskComplete({
            taskId: task.id,
            projectId: task.projectId,
            panelId,
            status: AsyncTaskStatus.SUCCEEDED,
            progress: 100,
            metadata: { actionSemantic },
        });

        return { taskId: task.id, status: AsyncTaskStatus.SUCCEEDED, updated: true };
    } catch (error) {
        const errorMsg = error instanceof Error ? error.message : "Unknown error";
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: AsyncTaskStatus.FAILED, error: errorMsg, progress: 100 },
        });

        emitTaskComplete({
            taskId: task.id,
            projectId: task.projectId,
            panelId,
            status: AsyncTaskStatus.FAILED,
            error: errorMsg,
            progress: 100,
        });

        return { taskId: task.id, status: AsyncTaskStatus.FAILED, updated: true, error: errorMsg };
    }
}
