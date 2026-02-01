import prisma from "@/lib/infra/db";
import { AsyncTask } from "@prisma/client";
import { emitTaskComplete, emitTaskUpdate } from "@/lib/ws";
import { claimAsyncTask } from "@/lib/tasks/handlers/taskClaim";
import { logger } from "@/lib/infra/logger";

interface SnapshotData {
    characterId: string;
    knowledgeState?: Record<string, unknown> | null;
    relationships?: unknown[] | null;
    emotionalState?: string | null;
    physicalState?: string | null;
}

interface CharacterSnapshotMetadata {
    snapshots: SnapshotData[];
    result?: {
        created: number;
        updated: number;
        skipped: number;
    };
}

/**
 * Handle Character Snapshot Bulk Task
 * Creates/updates character state snapshots in batch
 */
export async function handleCharacterSnapshotBulkTask(task: AsyncTask) {
    if (task.status !== "PENDING" && task.status !== "RUNNING") return null;
    if (!(await claimAsyncTask(task))) return null;

    try {
        // Mark as running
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

        const metadata = JSON.parse(task.metadata || "{}") as CharacterSnapshotMetadata;
        const { snapshots } = metadata;

        if (!snapshots || snapshots.length === 0) {
            throw new Error("No snapshots provided");
        }

        // Get episode for validation
        const episode = await prisma.episode.findUnique({
            where: { id: task.episodeId },
            select: { id: true, episodeNumber: true },
        });

        if (!episode) {
            throw new Error("Episode not found");
        }

        // Update progress
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { progress: 20 }
        });
        emitTaskUpdate({
            taskId: task.id,
            episodeId: task.episodeId,
            status: "RUNNING",
            progress: 20
        });

        // Process snapshots in transaction
        let created = 0;
        let updated = 0;
        let skipped = 0;
        const totalSnapshots = snapshots.length;

        await prisma.$transaction(async (tx) => {
            const processedSnapshots = [];
            let processedCount = 0;

            for (const snap of snapshots) {
                // Check if character exists in this episode
                const character = await tx.character.findFirst({
                    where: { id: snap.characterId, episodeId: task.episodeId },
                });

                if (!character) {
                    skipped++;
                    processedCount++;
                    continue; // Skip invalid characters
                }

                // Check if snapshot already exists
                const existing = await tx.characterStateSnapshot.findUnique({
                    where: {
                        characterId_episodeId: {
                            characterId: snap.characterId,
                            episodeId: task.episodeId,
                        },
                    },
                });

                const upserted = await tx.characterStateSnapshot.upsert({
                    where: {
                        characterId_episodeId: {
                            characterId: snap.characterId,
                            episodeId: task.episodeId,
                        },
                    },
                    create: {
                        characterId: snap.characterId,
                        episodeId: task.episodeId,
                        episodeOrder: episode.episodeNumber ?? 1,
                        knowledgeState: snap.knowledgeState ? JSON.stringify(snap.knowledgeState) : null,
                        relationships: snap.relationships ? JSON.stringify(snap.relationships) : null,
                        emotionalState: snap.emotionalState,
                        physicalState: snap.physicalState,
                    },
                    update: {
                        knowledgeState: snap.knowledgeState ? JSON.stringify(snap.knowledgeState) : null,
                        relationships: snap.relationships ? JSON.stringify(snap.relationships) : null,
                        emotionalState: snap.emotionalState,
                        physicalState: snap.physicalState,
                    },
                });

                if (existing) {
                    updated++;
                } else {
                    created++;
                }

                processedSnapshots.push(upserted);
                processedCount++;

                // Update progress incrementally
                const currentProgress = 20 + Math.floor((processedCount / totalSnapshots) * 70);
                await prisma.asyncTask.update({
                    where: { id: task.id },
                    data: { progress: currentProgress }
                });
                emitTaskUpdate({
                    taskId: task.id,
                    episodeId: task.episodeId,
                    status: "RUNNING",
                    progress: currentProgress
                });
            }

            return processedSnapshots;
        });

        const result: CharacterSnapshotMetadata = {
            ...metadata,
            result: {
                created,
                updated,
                skipped,
            }
        };

        // Mark as succeeded
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: "SUCCEEDED",
                progress: 100,
                metadata: JSON.stringify(result),
            }
        });

        emitTaskComplete({
            taskId: task.id,
            episodeId: task.episodeId,
            status: "SUCCEEDED",
            progress: 100,
            metadata: result
        });

        logger.info('[CharacterSnapshot] Completed', {
            episodeId: task.episodeId,
            created,
            updated,
            skipped,
        });

        return { taskId: task.id, status: "SUCCEEDED", updated: true };

    } catch (error) {
        logger.error('[CharacterSnapshot] Task failed', {
            taskId: task.id,
            error: error instanceof Error ? error.message : String(error),
        });
        const errorMessage = error instanceof Error ? error.message : String(error);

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
