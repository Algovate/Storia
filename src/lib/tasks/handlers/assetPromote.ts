import prisma from "@/lib/infra/db";
import { AsyncTask } from "@prisma/client";
import { emitTaskComplete, emitTaskUpdate } from "@/lib/ws";
import { claimAsyncTask } from "@/lib/tasks/handlers/taskClaim";

interface AssetPromoteMetadata {
    characterIds?: string[];
    result?: {
        promoted: number;
        linked: number;
        skipped: number;
        promotedNames: string[];
        errors: string[];
    };
}

/**
 * Handle Asset Promote Bulk Task
 * Promotes episode characters to series character templates in batch
 */
export async function handleAssetPromoteBulkTask(task: AsyncTask) {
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

        const metadata = JSON.parse(task.metadata || "{}") as AssetPromoteMetadata;
        const { characterIds } = metadata;

        if (!characterIds || characterIds.length === 0) {
            throw new Error("No character IDs provided");
        }

        // Get episode and series info
        const episode = await prisma.episode.findUnique({
            where: { id: task.episodeId },
            select: { seriesId: true },
        });

        if (!episode?.seriesId) {
            throw new Error("Episode is not linked to a series");
        }

        const seriesId = episode.seriesId;

        const promotedNames: string[] = [];
        const errors: string[] = [];
        let promoted = 0;
        let linked = 0;
        let skipped = 0;

        const totalCharacters = characterIds.length;
        let processedCount = 0;

        for (const characterId of characterIds) {
            try {
                // Fetch the episode character
                const projChar = await prisma.character.findUnique({
                    where: { id: characterId },
                    include: {
                        defaultForm: true,
                        episode: { select: { seriesId: true } }
                    },
                });

                if (!projChar) {
                    errors.push(`Character ID ${characterId} not found`);
                    skipped++;
                    processedCount++;
                    continue;
                }

                // Verify belongs to series
                if (projChar.episode.seriesId !== seriesId) {
                    errors.push(`Character "${projChar.name}" does not belong to this series`);
                    skipped++;
                    processedCount++;
                    continue;
                }

                // Check if already exists
                const existing = await prisma.seriesCharacter.findFirst({
                    where: { seriesId, name: projChar.name },
                });

                if (existing) {
                    errors.push(`Series character "${projChar.name}" already exists`);
                    skipped++;
                    processedCount++;
                    continue;
                }

                // Get best image from fields
                const f = projChar.defaultForm;
                const imageUrl = f?.faceSheetImageUrl || f?.threeViewImageUrl || f?.actionPoseImageUrl || f?.outfitDesignImageUrl || f?.itemDesignImageUrl || null;

                // Create series character
                const seriesChar = await prisma.seriesCharacter.create({
                    data: {
                        seriesId,
                        name: projChar.name,
                        description: projChar.description,
                        appearance: projChar.appearance,
                        clothing: projChar.clothing,
                        colors: projChar.colors,
                        personality: projChar.personality,
                        gender: projChar.gender,
                        ageRange: projChar.ageRange,
                        profession: projChar.profession,
                        storyRole: projChar.storyRole,
                        background: projChar.background,
                        voiceConfig: projChar.voiceConfig,
                        imageUrl: imageUrl,
                        thumbnailUrl: imageUrl,
                        imageData: null, // imageData is not stored for URL fields
                        isConfirmed: true, // Auto-confirm promoted assets
                    },
                });

                // Link back
                await prisma.character.update({
                    where: { id: characterId },
                    data: { seriesCharacterId: seriesChar.id },
                });

                promotedNames.push(projChar.name);
                promoted++;
                linked++;

            } catch (error) {
                const errorMsg = error instanceof Error ? error.message : String(error);
                errors.push(`Error promoting character: ${errorMsg}`);
                skipped++;
            }

            processedCount++;

            // Update progress
            const currentProgress = 10 + Math.floor((processedCount / totalCharacters) * 80);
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

        const result: AssetPromoteMetadata = {
            ...metadata,
            result: {
                promoted,
                linked,
                skipped,
                promotedNames,
                errors,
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

        console.log(`[AssetPromote] Completed for episode ${task.episodeId}: ${promoted} promoted, ${skipped} skipped`);

        return { taskId: task.id, status: "SUCCEEDED", updated: true };

    } catch (error) {
        console.error(`[AssetPromote] Failed for task ${task.id}:`, error);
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
