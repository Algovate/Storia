import prisma from "@/lib/infra/db";
import { AsyncTask } from "@prisma/client";
import { claimAsyncTask } from "@/lib/tasks/handlers/taskClaim";
import { markTaskRunning, markTaskComplete, markTaskFailed, createProgressUpdater } from "./taskHelpers";

interface AssetSyncMetadata {
    characterIds?: string[];
    direction?: "to-series" | "from-series";
    result?: {
        synced: number;
        skipped: number;
        errors: string[];
    };
}

/**
 * Handle Asset Sync Bulk Task
 * Syncs episode characters to their linked series character templates
 */
export async function handleAssetSyncBulkTask(task: AsyncTask) {
    if (task.status !== "PENDING" && task.status !== "RUNNING") return null;
    if (!(await claimAsyncTask(task))) return null;

    try {
        await markTaskRunning(task);

        const metadata = JSON.parse(task.metadata || "{}") as AssetSyncMetadata;
        const { characterIds, direction = "to-series" } = metadata;

        if (!characterIds || characterIds.length === 0) {
            throw new Error("未提供角色 ID");
        }

        const errors: string[] = [];
        let synced = 0;
        let skipped = 0;

        const updateProgress = createProgressUpdater(task, characterIds.length);
        let processedCount = 0;

        for (const characterId of characterIds) {
            try {
                const character = await prisma.character.findUnique({
                    where: { id: characterId },
                    include: {
                        defaultForm: true
                    },
                });

                if (!character) {
                    errors.push(`角色 ID ${characterId} 未找到`);
                    skipped++;
                    processedCount++;
                    continue;
                }

                if (!character.seriesCharacterId) {
                    errors.push(`角色 "${character.name}" 未关联系列角色`);
                    skipped++;
                    processedCount++;
                    continue;
                }

                // Get reference image from default form fields
                const f = character.defaultForm;
                const imageUrl = f?.faceSheetImageUrl || f?.threeViewImageUrl || f?.actionPoseImageUrl || f?.outfitDesignImageUrl || f?.itemDesignImageUrl || null;

                if (direction === "to-series") {
                    // Sync episode character data to series character
                    await prisma.seriesCharacter.update({
                        where: { id: character.seriesCharacterId },
                        data: {
                            description: character.description,
                            appearance: character.appearance,
                            clothing: character.clothing,
                            colors: character.colors,
                            personality: character.personality,
                            gender: character.gender,
                            ageRange: character.ageRange,
                            profession: character.profession,
                            storyRole: character.storyRole,
                            background: character.background,
                            voiceConfig: character.voiceConfig,
                            imageUrl: imageUrl,
                            thumbnailUrl: imageUrl,
                            imageData: null,
                            isConfirmed: true,
                        },
                    });

                    // Update sync tracking
                    await prisma.character.update({
                        where: { id: characterId },
                        data: { lastSyncedAt: new Date() },
                    });
                }

                synced++;

            } catch (error) {
                const errorMsg = error instanceof Error ? error.message : String(error);
                errors.push(`同步角色失败: ${errorMsg}`);
                skipped++;
            }

            processedCount++;
            await updateProgress(processedCount);
        }

        const result: AssetSyncMetadata = {
            ...metadata,
            result: {
                synced,
                skipped,
                errors,
            }
        };

        await markTaskComplete(task, result);

        console.log(`[AssetSync] 完成项目 ${task.episodeId}: ${synced} 已同步, ${skipped} 已跳过`);

        return { taskId: task.id, status: "SUCCEEDED" as const, updated: true };

    } catch (error) {
        console.error(`[AssetSync] 任务 ${task.id} 失败:`, error);
        return await markTaskFailed(task, error as Error);
    }
}
