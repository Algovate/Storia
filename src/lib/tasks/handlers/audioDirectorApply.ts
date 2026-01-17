import prisma from "@/lib/infra/db";
import { AsyncTaskStatus } from "@prisma/client";
import { applyAudioDirectorPlanToPanels } from "@/lib/audio/directorPlan";
import { claimAsyncTask } from "@/lib/tasks/handlers/taskClaim";
import type { SoundDesignSpec } from "@/types/episode";
import type { AudioDirectorPlan } from "@/types/audioDirectorPlan";
import { emitTaskComplete, emitTaskUpdate } from "@/lib/ws";

export async function handleAudioDirectorApplyTask(task: {
    id: string;
    episodeId: string;
    status: string;
    metadata: string | null;
    updatedAt?: Date;
}) {
    if (task.status !== AsyncTaskStatus.PENDING && task.status !== AsyncTaskStatus.RUNNING) {
        return null;
    }
    if (!task.updatedAt) {
        return { taskId: task.id, status: AsyncTaskStatus.FAILED, updated: false, error: "Missing updatedAt" };
    }
    if (!(await claimAsyncTask({ id: task.id, status: task.status, updatedAt: task.updatedAt }))) return null;

    try {
        const metadata = parseMetadata(task.metadata);
        const lastProcessedIndex = metadata.lastProcessedIndex ?? 0;
        const previousUpdatedCount = metadata.updatedCount ?? 0;

        const episode = await prisma.episode.findUnique({
            where: { id: task.episodeId },
            select: {
                audioDirectorPlan: true,
                panels: {
                    orderBy: { order: "asc" },
                    select: {
                        id: true,
                        order: true,
                        sceneId: true,
                        emotion: true,
                        rhythmTag: true,
                        videoDuration: true,
                        dialogue: true,
                        narration: true,
                        soundDesignSpec: true,
                    },
                },
            },
        });

        if (!episode?.audioDirectorPlan) {
            throw new Error("Audio director plan not found");
        }

        let plan: AudioDirectorPlan | null = null;
        try {
            plan = JSON.parse(episode.audioDirectorPlan) as AudioDirectorPlan;
        } catch {
            throw new Error("Invalid audio director plan");
        }

        if (!plan?.segments?.length) {
            throw new Error("Audio director plan has no segments");
        }

        const directorPanels = episode.panels.map(panel => ({
            id: panel.id,
            order: panel.order,
            sceneId: panel.sceneId,
            sceneMood: null,
            emotion: panel.emotion,
            rhythmTag: panel.rhythmTag,
            videoDuration: panel.videoDuration,
            dialogue: panel.dialogue,
            narration: panel.narration,
            soundDesignSpec: panel.soundDesignSpec as string | SoundDesignSpec | null,
        }));

        const panelUpdates = applyAudioDirectorPlanToPanels(plan, directorPanels);

        if (panelUpdates.length === 0) {
            await prisma.asyncTask.update({
                where: { id: task.id },
                data: {
                    status: AsyncTaskStatus.SUCCEEDED,
                    progress: 100,
                    metadata: JSON.stringify({
                        ...(task.metadata ? parseMetadata(task.metadata) : {}),
                        updatedCount: previousUpdatedCount,
                        segments: plan.segments.length,
                    }),
                },
            });

            emitTaskComplete({
                episodeId: task.episodeId,
                taskId: task.id,
                status: AsyncTaskStatus.SUCCEEDED,
                progress: 100,
            });

            return { taskId: task.id, status: AsyncTaskStatus.SUCCEEDED, updated: true };
        }

        const BATCH_SIZE = 50;
        const batch = panelUpdates.slice(lastProcessedIndex, lastProcessedIndex + BATCH_SIZE);
        const nextIndex = lastProcessedIndex + batch.length;
        const isComplete = nextIndex >= panelUpdates.length;

        await prisma.$transaction(
            batch.map(update => prisma.panel.update({
                where: { id: update.panelId },
                data: { soundDesignSpec: update.soundDesignSpec },
            }))
        );

        const updatedCount = previousUpdatedCount + batch.length;
        const progress = isComplete
            ? 100
            : Math.min(99, Math.round((nextIndex / panelUpdates.length) * 100));

        const updatedMetadata = JSON.stringify({
            ...(task.metadata ? parseMetadata(task.metadata) : {}),
            lastProcessedIndex: nextIndex,
            updatedCount,
            segments: plan.segments.length,
            panelCount: panelUpdates.length,
        });

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: isComplete ? AsyncTaskStatus.SUCCEEDED : AsyncTaskStatus.RUNNING,
                progress,
                metadata: updatedMetadata,
            },
        });

        if (isComplete) {
            emitTaskComplete({
                episodeId: task.episodeId,
                taskId: task.id,
                status: AsyncTaskStatus.SUCCEEDED,
                progress: 100,
            });
            return { taskId: task.id, status: AsyncTaskStatus.SUCCEEDED, updated: true };
        }

        emitTaskUpdate({
            episodeId: task.episodeId,
            taskId: task.id,
            status: AsyncTaskStatus.RUNNING,
            progress,
        });

        return { taskId: task.id, status: AsyncTaskStatus.RUNNING, updated: true };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Audio director apply failed";

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: AsyncTaskStatus.FAILED,
                progress: 100,
                error: errorMessage,
            },
        });

        emitTaskComplete({
            episodeId: task.episodeId,
            taskId: task.id,
            status: AsyncTaskStatus.FAILED,
            progress: 100,
            error: errorMessage,
        });

        return { taskId: task.id, status: AsyncTaskStatus.FAILED, updated: true, error: errorMessage };
    }
}

function parseMetadata(metadata: string | null): {
    lastProcessedIndex?: number;
    panelCount?: number;
    updatedCount?: number;
} {
    if (!metadata) return {};
    try {
        return JSON.parse(metadata) as {
            lastProcessedIndex?: number;
            panelCount?: number;
            updatedCount?: number;
        };
    } catch {
        return {};
    }
}
