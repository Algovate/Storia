import prisma from "@/lib/db";
import { AsyncTask } from "@prisma/client";
import { emitTaskComplete, emitTaskUpdate } from "@/lib/socket";
import { claimAsyncTask } from "@/lib/taskHandlers/taskClaim";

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
 * Promotes project characters to series character templates in batch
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
            projectId: task.projectId,
            status: "RUNNING",
            progress: 10
        });

        const metadata = JSON.parse(task.metadata || "{}") as AssetPromoteMetadata;
        const { characterIds } = metadata;

        if (!characterIds || characterIds.length === 0) {
            throw new Error("No character IDs provided");
        }

        // Get project and series info
        const project = await prisma.project.findUnique({
            where: { id: task.projectId },
            select: { seriesId: true },
        });

        if (!project?.seriesId) {
            throw new Error("Project is not linked to a series");
        }

        const seriesId = project.seriesId;

        const promotedNames: string[] = [];
        const errors: string[] = [];
        let promoted = 0;
        let linked = 0;
        let skipped = 0;

        const totalCharacters = characterIds.length;
        let processedCount = 0;

        for (const characterId of characterIds) {
            try {
                // Fetch the project character
                const projChar = await prisma.character.findUnique({
                    where: { id: characterId },
                    include: {
                        referenceImage: true,
                        project: { select: { seriesId: true } }
                    },
                });

                if (!projChar) {
                    errors.push(`Character ID ${characterId} not found`);
                    skipped++;
                    processedCount++;
                    continue;
                }

                // Verify belongs to series
                if (projChar.project.seriesId !== seriesId) {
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
                        imageUrl: projChar.referenceImage?.imageUrl,
                        thumbnailUrl: projChar.referenceImage?.thumbnailUrl,
                        imageData: projChar.referenceImage?.imageData,
                        isConfirmed: projChar.referenceImage?.isConfirmed ?? false,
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
                projectId: task.projectId,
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
            projectId: task.projectId,
            status: "SUCCEEDED",
            progress: 100,
            metadata: result
        });

        console.log(`[AssetPromote] Completed for project ${task.projectId}: ${promoted} promoted, ${skipped} skipped`);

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
            projectId: task.projectId,
            status: "FAILED",
            error: errorMessage
        });

        return { taskId: task.id, status: "FAILED", updated: true, error: errorMessage };
    }
}
