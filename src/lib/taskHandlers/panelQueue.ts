import prisma from "@/lib/db";
import { AsyncTask, PanelStatus, Project } from "@prisma/client";
import {
    processSinglePanel,
    loadImageAsBase64,
    generateProjectThumbnail,
    type CharacterWithRef,
    type PanelWithScene
} from "@/lib/panelGeneration";
import { type CharacterReferenceInput, type HighFidelityOptions } from "@/lib/gemini";
import { getConsistencyProfile } from "@/lib/consistencyProfiles";
import { getStyleContext } from "@/lib/styleComposer";
import { emitTaskUpdate, emitPanelUpdate } from "@/lib/socket";
import { claimAsyncTask } from "@/lib/taskHandlers/taskClaim";

export async function handleQueuedPanelTask(task: AsyncTask) {
    if (task.status !== "PENDING" && task.status !== "RUNNING") return null;
    if (!(await claimAsyncTask(task))) return null;
    if (!task.projectId || !task.panelId) return null;

    try {
        // Update to RUNNING for newly claimed tasks
        if (task.status === "PENDING") {
            await prisma.asyncTask.update({
                where: { id: task.id },
                data: { status: "RUNNING", progress: 0 }
            });
        }

        // Fetch context
        const projectRaw = await prisma.project.findUnique({
            where: { id: task.projectId },
            include: {
                series: {
                    select: {
                        colorPalette: true,
                        lightingStyle: true,
                        textureStyle: true,
                        globalNegativePrompt: true,
                    },
                },
                characters: { include: { referenceImage: true } },
                panels: {
                    orderBy: { order: "asc" },
                    include: { scene: { include: { referenceImage: true } } }
                }
            },
        });

        // Type assertion to include imageGenModel and skipConsistencyCheck (added to schema)
        const project = projectRaw as (Project & typeof projectRaw & { imageGenModel?: string; skipConsistencyCheck?: boolean });

        const panel = await prisma.panel.findUnique({
            where: { id: task.panelId },
            include: { scene: { include: { referenceImage: true } } }
        });

        if (!project || !panel) {
            throw new Error("Project or Panel not found");
        }

        // Validate Main Character (Context Logic duplicated from original route for self-contained handler)
        const mainCharacter = (project.characters as CharacterWithRef[]).find((c) => c.isMain);
        if (!mainCharacter?.referenceImage?.isConfirmed) {
            throw new Error("Main character reference image missing or unconfirmed");
        }

        const referenceImageData = await loadImageAsBase64(mainCharacter.referenceImage.imageUrl);
        if (!referenceImageData) {
            throw new Error("Failed to load reference image");
        }

        // Build Description
        let characterDescription = `${mainCharacter.name}: ${mainCharacter.appearance}. Wearing ${mainCharacter.clothing}. Colors: ${mainCharacter.colors}`;
        if (mainCharacter.profession) characterDescription += `. Profession: ${mainCharacter.profession}`;
        if (mainCharacter.storyRole) characterDescription += `. Story role: ${mainCharacter.storyRole}`;
        if (mainCharacter.personality) characterDescription += `. Personality: ${mainCharacter.personality}`;
        if (mainCharacter.description) characterDescription += `. ${mainCharacter.description}`;

        // Config
        const aspectRatio = project.aspectRatio || "16:9";
        const styleContext = getStyleContext(project);
        const consistencyProfile = getConsistencyProfile(project.stylePreset);

        // Parse skipConsistencyCheck from task metadata, defaulting to project-level setting
        let skipConsistencyCheck = project.skipConsistencyCheck ?? true;
        if (task.metadata) {
            try {
                const metadata = typeof task.metadata === 'string' ? JSON.parse(task.metadata) : task.metadata;
                if (metadata.skipConsistencyCheck !== undefined) {
                    skipConsistencyCheck = metadata.skipConsistencyCheck === true;
                }
            } catch {
                // Ignore parse error
            }
        }

        // Collect all character reference images for multi-character consistency
        // Nano Banana Pro supports up to 5 human reference images
        const allCharacterRefs: CharacterReferenceInput[] = [];
        for (const char of project.characters as CharacterWithRef[]) {
            if (char.referenceImage?.isConfirmed && char.referenceImage.imageUrl) {
                const charImageData = await loadImageAsBase64(char.referenceImage.imageUrl);
                if (charImageData) {
                    allCharacterRefs.push({
                        name: char.name,
                        referenceImageData: charImageData,
                        isMain: char.isMain,
                    });
                }
            }
        }
        console.log(`[panelQueue] Collected ${allCharacterRefs.length} character reference(s) for multi-character consistency`);

        // High-fidelity options (can be extended to read from project settings)
        // For now, enable high-fidelity mode when we have multiple character refs
        const highFidelityOptions: HighFidelityOptions | null = allCharacterRefs.length > 1
            ? { enabled: true, resolution: "2K" }
            : null;

        // Previous panel data (Optional/Best Effort: Try to find immediately preceding panel's image)
        // In a strict queue, we might want to wait, but for parallel processing we often skip strict dependency for speed unless strictly enforced.
        // For now, consistent with current behavior, we might miss immediate previous context if running fully parallel,
        // but let's try to fetch previous panel from DB.

        // Logic to get previous panel image is complex to do perfectly in async parallel.
        // We'll skip strict previous panel context for now or implementation would be to look up panel.order - 1.

        // Check for CANCELLATION before starting generation (Optimization)
        const preGenTaskCheck = await prisma.asyncTask.findUnique({
            where: { id: task.id },
            select: { status: true }
        });
        if ((preGenTaskCheck?.status as string) === "CANCELLED") {
            console.log(`[panelQueue] Task ${task.id} cancelled before generation.`);
            return { taskId: task.id, status: "CANCELLED", updated: true };
        }

        let previousPanelData: string | undefined;

        // Execute Generation
        const { result } = await processSinglePanel(
            panel as unknown as PanelWithScene, // Type assertion if needed or fix usage
            project.id,
            styleContext,
            consistencyProfile,
            referenceImageData,
            characterDescription,
            aspectRatio,
            previousPanelData,
            project.panels as unknown as PanelWithScene[],
            project.globalNegativePrompt,
            skipConsistencyCheck,
            allCharacterRefs.length > 0 ? allCharacterRefs : null,
            highFidelityOptions,
            project.imageGenModel
        );

        // Check for CANCELLATION before saving result
        const currentTask = await prisma.asyncTask.findUnique({
            where: { id: task.id },
            select: { status: true }
        });

        if ((currentTask?.status as string) === "CANCELLED") {
            console.log(`[panelQueue] Task ${task.id} was cancelled by user. Discarding result.`);

            // Reset panel to PENDING so it can be retried
            await prisma.panel.update({
                where: { id: panel.id },
                data: { status: "PENDING", errorMessage: "Task cancelled by user" }
            });

            return { taskId: task.id, status: "CANCELLED", updated: true };
        }

        if (result.status === "APPROVED") {
            // Success
            await prisma.asyncTask.update({
                where: { id: task.id },
                data: {
                    status: "SUCCEEDED",
                    resultUrl: result.imageUrl,
                    progress: 100
                }
            });

            // Emit task update for task queue UI
            emitTaskUpdate({
                taskId: task.id,
                projectId: project.id,
                status: "SUCCEEDED",
                progress: 100,
                resultUrl: result.imageUrl,
            });

            emitPanelUpdate({
                panelId: panel.id,
                projectId: project.id,
                status: "APPROVED",
                imageUrl: result.imageUrl,
            });

            // Thumbnail check
            if (result.imageUrl && !project.thumbnailUrl) {
                const thumbnailUrl = await generateProjectThumbnail(project.id, result.imageUrl);
                if (thumbnailUrl) {
                    await prisma.project.update({
                        where: { id: project.id },
                        data: { thumbnailUrl },
                    });
                }
            }

            return { taskId: task.id, status: "SUCCEEDED", updated: true };
        } else {
            // FAILED or REJECTED
            // For both cases, if we have an image URL, we should save it to the task so the user can see what was generated
            // console.log(`[panelQueue] Task ${task.id} finished with status ${result.status}. Result Error: ${result.errorMessage}`);

            const isRejected = result.status === "REJECTED";
            const errorMessage = result.errorMessage || (isRejected ? "一致性检测未通过 (已拒绝)" : "生成失败");

            await prisma.asyncTask.update({
                where: { id: task.id },
                data: {
                    status: "FAILED", // Task itself failed to produce a valid final result
                    error: errorMessage,
                    resultUrl: result.imageUrl, // Save the rejected/failed image
                    progress: 100
                }
            });

            // Emit task update for task queue UI
            emitTaskUpdate({
                taskId: task.id,
                projectId: project.id,
                status: "FAILED",
                progress: 100,
                error: errorMessage,
                resultUrl: result.imageUrl,
            });

            // Also update Panel status so UI reflects it if looking at panel directly
            // (processSinglePanel already updates the panel, but we emit event here)
            if (panel) {
                emitPanelUpdate({
                    panelId: panel.id,
                    projectId: project.id,
                    status: result.status as PanelStatus, // Use actual status (REJECTED/FAILED)
                    errorMessage,
                    imageUrl: result.imageUrl // Emit image URL too
                });
            }

            // Return as failed but processed
            return { taskId: task.id, status: "FAILED", error: errorMessage, updated: true };
        }

    } catch (e) {
        const errorMessage = e instanceof Error ? e.message : "Unknown error";
        console.error(`PANEL_GENERATION task ${task.id} failed:`, errorMessage);

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: "FAILED",
                error: errorMessage,
                progress: 100
            }
        });

        // Emit task update for task queue UI
        emitTaskUpdate({
            taskId: task.id,
            projectId: task.projectId,
            status: "FAILED",
            progress: 100,
            error: errorMessage,
        });

        // Also update Panel status to FAILED so UI reflects it if looking at panel directly
        if (task.panelId) {
            await prisma.panel.update({
                where: { id: task.panelId },
                data: {
                    status: "FAILED",
                    errorMessage: errorMessage
                }
            });
            emitPanelUpdate({
                panelId: task.panelId,
                projectId: task.projectId,
                status: "FAILED",
                errorMessage
            });
        }

        return { taskId: task.id, status: "FAILED", error: errorMessage, updated: true };
    }
}
