/**
 * Image Artifact Cleanup Task Handler
 * Periodically cleans up old image artifacts based on configured limits
 */

import prisma from "@/lib/infra/db";
import { logger } from "@/lib/infra/logger";
import { AsyncTask, AsyncTaskStatus } from "@prisma/client";
import { claimAsyncTask } from "./taskClaim";
import { emitTaskUpdate, emitTaskComplete } from "@/lib/ws";
import { ImageArtifactService } from "@/lib/episode/services/imageArtifactService";
import { getArtifactConfig } from "@/lib/config/server";
import type { ImageArtifactType } from "@prisma/client";

export async function handleImageArtifactCleanupTask(task: AsyncTask) {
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
        const config = getArtifactConfig();
        if (!config.artifact_management.enabled || !config.artifact_management.cleanup.auto_cleanup) {
            await prisma.asyncTask.update({
                where: { id: task.id },
                data: {
                    status: AsyncTaskStatus.SUCCEEDED,
                    progress: 100,
                    metadata: JSON.stringify({ message: "Cleanup disabled in config" }),
                },
            });
            return { taskId: task.id, status: AsyncTaskStatus.SUCCEEDED, updated: true };
        }

        emitTaskUpdate({
            taskId: task.id,
            episodeId: task.episodeId,
            panelId: null,
            status: AsyncTaskStatus.RUNNING,
            progress: 10,
        });

        // Get all unique resource combinations that need cleanup
        const resources = await prisma.imageArtifactHistory.groupBy({
            by: ["resourceType", "resourceId", "artifactType"],
            where: {
                isDeleted: false,
            },
            _count: {
                id: true,
            },
        });

        let totalCleaned = 0;
        let processedCount = 0;

        for (const resource of resources) {
            const limit = ImageArtifactService.getImageArtifactLimit(
                resource.artifactType as ImageArtifactType
            );

            // Only cleanup if we exceed the limit
            if (resource._count.id > limit) {
                try {
                    const cleaned = await ImageArtifactService.cleanupOldArtifacts(
                        resource.resourceType as any,
                        resource.resourceId,
                        resource.artifactType as ImageArtifactType
                    );
                    totalCleaned += cleaned;
                } catch (error) {
                    logger.warn(
                        `[ImageArtifactCleanup] Failed to cleanup ${resource.resourceType}:${resource.resourceId}`,
                        error
                    );
                }
            }

            processedCount++;
            const progress = 10 + Math.floor((processedCount / resources.length) * 80);

            emitTaskUpdate({
                taskId: task.id,
                episodeId: task.episodeId,
                panelId: null,
                status: AsyncTaskStatus.RUNNING,
                progress,
            });
        }

        const resultMetadata = {
            totalCleaned,
            resourcesProcessed: processedCount,
            resourcesTotal: resources.length,
        };

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: AsyncTaskStatus.SUCCEEDED,
                progress: 100,
                metadata: JSON.stringify(resultMetadata),
            },
        });

        emitTaskComplete({
            taskId: task.id,
            episodeId: task.episodeId,
            panelId: null,
            status: AsyncTaskStatus.SUCCEEDED,
            progress: 100,
            metadata: resultMetadata,
        });

        logger.info(
            `[ImageArtifactCleanup] Cleaned up ${totalCleaned} old image artifacts across ${processedCount} resources`
        );

        return { taskId: task.id, status: AsyncTaskStatus.SUCCEEDED, updated: true };
    } catch (error) {
        const errorMsg = error instanceof Error ? error.message : "Unknown error";
        logger.error("[ImageArtifactCleanup] Cleanup task failed:", error);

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
