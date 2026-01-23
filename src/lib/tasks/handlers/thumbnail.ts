import prisma from "@/lib/infra/db";
import { AsyncTask, AsyncTaskStatus } from "@prisma/client";
import { generateThumbnail } from "@/lib/image/operations";
import { loadPublicImageAsBase64 } from "@/lib/image/operations";
import { emitTaskUpdate, emitTaskComplete } from "@/lib/ws";
import { claimAsyncTask } from "@/lib/tasks/handlers/taskClaim";

export async function handleThumbnailTask(task: AsyncTask) {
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

    try {
        emitTaskUpdate({
            taskId: task.id,
            episodeId: task.episodeId,
            panelId: null,
            status: AsyncTaskStatus.RUNNING,
            progress: 10,
        });

        const episode = await prisma.episode.findUnique({
            where: { id: task.episodeId },
        });

        if (!episode) {
            throw new Error("Episode not found");
        }

        const firstPanel = await prisma.panel.findFirst({
            where: {
                episodeId: task.episodeId,
                imageUrl: { not: null },
                status: "APPROVED",
            },
            orderBy: { order: "asc" },
        });

        if (!firstPanel?.imageUrl) {
            throw new Error("No approved panels with images");
        }

        const panelImageData = await loadPublicImageAsBase64(firstPanel.imageUrl);
        if (!panelImageData) {
            throw new Error("Failed to load panel image");
        }

        emitTaskUpdate({
            taskId: task.id,
            episodeId: task.episodeId,
            panelId: null,
            status: AsyncTaskStatus.RUNNING,
            progress: 60,
        });

        const thumbnailUrl = await generateThumbnail(
            panelImageData,
            `episode_${task.episodeId}.png`,
            "public/images",
            400,
            300
        );

        await prisma.episode.update({
            where: { id: task.episodeId },
            data: { thumbnailUrl },
        });

        // Save to artifact history (for "抽卡" backtracking)
        try {
            const { ImageArtifactService } = await import("@/lib/episode/services/imageArtifactService");
            await ImageArtifactService.saveImageArtifact({
                artifactType: "EPISODE_THUMBNAIL",
                resourceId: task.episodeId,
                resourceType: "episode",
                imageUrl: thumbnailUrl,
                thumbnailUrl: null, // Thumbnail is already a thumbnail
                prompt: null,
                model: null,
                metadata: {
                    source: "auto_generated",
                    sourcePanelId: firstPanel.id,
                },
                episodeId: task.episodeId,
                seriesId: episode.seriesId || null,
                batchId: null,
                generationIndex: null,
                setActive: false, // Let user manually select from history
            });
        } catch (error) {
            // Log error but don't fail the task
            console.error("[handleThumbnailTask] Failed to save artifact history:", error);
        }

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: AsyncTaskStatus.SUCCEEDED,
                progress: 100,
                resultUrl: thumbnailUrl,
            },
        });

        emitTaskComplete({
            taskId: task.id,
            episodeId: task.episodeId,
            panelId: null,
            status: AsyncTaskStatus.SUCCEEDED,
            progress: 100,
            resultUrl: thumbnailUrl,
        });

        return { taskId: task.id, status: AsyncTaskStatus.SUCCEEDED, updated: true };
    } catch (error) {
        const errorMsg = error instanceof Error ? error.message : "Unknown error";

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: AsyncTaskStatus.FAILED,
                error: errorMsg,
                progress: 100,
            },
        });

        emitTaskComplete({
            taskId: task.id,
            episodeId: task.episodeId,
            panelId: null,
            status: AsyncTaskStatus.FAILED,
            error: errorMsg,
            progress: 100,
        });

        return { taskId: task.id, status: AsyncTaskStatus.FAILED, updated: true, error: errorMsg };
    }
}
