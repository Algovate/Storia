import prisma from "@/lib/db";
import { AsyncTask, PanelStatus, Episode } from "@prisma/client";
import type { EpisodeSanitizationConfig, SeriesSanitizationConfig } from "@/types/episode";
import {
    processSinglePanel,
    loadImageAsBase64,
    generateEpisodeThumbnail,
    type PanelWithScene
} from "@/lib/panels/generation";
import { type CharacterReferenceInput, type HighFidelityOptions } from "@/lib/ai/imageGenerator";
import { getConsistencyProfile } from "@/lib/style/consistencyProfiles";
import { getStyleContext } from "@/lib/style/composer";
import { emitTaskUpdate, emitPanelUpdate } from "@/lib/socket";
import { claimAsyncTask } from "@/lib/taskHandlers/taskClaim";
import { expandPanelAction } from "@/lib/ai/storyEngine";

const AUTO_EXPAND_ACTION_MIN_LEN = 80;

export async function handleQueuedPanelTask(task: AsyncTask) {
    if (task.status !== "PENDING" && task.status !== "RUNNING") return null;
    if (!(await claimAsyncTask(task))) return null;
    if (!task.episodeId || !task.panelId) return null;

    try {
        // Update to RUNNING for newly claimed tasks
        if (task.status === "PENDING") {
            await prisma.asyncTask.update({
                where: { id: task.id },
                data: { status: "RUNNING", progress: 0 }
            });
        }

        // Fetch context
        const episodeRaw = await prisma.episode.findUnique({
            where: { id: task.episodeId },
            include: {
                series: {
                    select: {
                        colorPalette: true,
                        lightingStyle: true,
                        textureStyle: true,
                        globalNegativePrompt: true,
                        sanitizationConfig: true,
                    },
                },
                characters: { include: { referenceImages: true } },
                panels: {
                    orderBy: { order: "asc" },
                    include: { scene: { include: { referenceImage: true } } }
                }
            },
        });

        // Type assertion to include imageGenModel and skipConsistencyCheck (added to schema)
        const episode = episodeRaw as (Episode & typeof episodeRaw & { imageGenModel?: string; skipConsistencyCheck?: boolean; autoExpandAction?: boolean });

        const panel = await prisma.panel.findUnique({
            where: { id: task.panelId },
            include: { scene: { include: { referenceImage: true } } }
        });

        if (!episode || !panel) {
            throw new Error("Episode or Panel not found");
        }

        let autoExpandAction = episode.autoExpandAction ?? true;
        if (task.metadata) {
            try {
                const metadata = typeof task.metadata === "string" ? JSON.parse(task.metadata) : task.metadata;
                if (metadata.autoExpandAction !== undefined) {
                    autoExpandAction = metadata.autoExpandAction === true;
                }
            } catch {
                // Ignore parse error
            }
        }
        const actionText = panel.action?.trim() || "";
        const shouldAutoExpand = autoExpandAction && actionText.length > 0 && actionText.length < AUTO_EXPAND_ACTION_MIN_LEN;
        if (shouldAutoExpand) {
            let characters: string[] = [];
            try {
                if (panel.charactersOnScreen) {
                    const parsed = JSON.parse(panel.charactersOnScreen);
                    if (Array.isArray(parsed)) {
                        characters = parsed.map((item) => String(item).trim()).filter(Boolean);
                    }
                }
            } catch {
                characters = [];
            }

            const context = {
                characters,
                dialogue: panel.dialogue || undefined,
                setting: panel.scene?.setting || panel.scene?.description || undefined,
            };

            try {
                const expandedAction = await expandPanelAction(actionText, context);
                if (expandedAction && expandedAction.trim()) {
                    panel.action = expandedAction.trim();
                    await prisma.panel.update({
                        where: { id: panel.id },
                        data: { action: panel.action },
                    });
                }
            } catch (error) {
                console.warn(`[panelQueue] Auto action expansion failed for panel ${panel.id}:`, error);
            }
        }

        // Validate Main Character (Context Logic duplicated from original route for self-contained handler)
        // Update: support multiple images
        const mainCharacter = (episode.characters as any[]).find((c) => c.isMain);
        const mainCharConfirmedImages = mainCharacter?.referenceImages?.filter((img: any) => img.isConfirmed) || [];

        if (!mainCharacter || mainCharConfirmedImages.length === 0) {
            throw new Error("Main character reference image missing or unconfirmed");
        }

        // Use the first confirmed image as primary for consistency check (preferably portrait or 1st one)
        const primaryImage = mainCharConfirmedImages.find((img: any) => img.imageType === "portrait") || mainCharConfirmedImages[0];
        const referenceImageData = await loadImageAsBase64(primaryImage.imageUrl);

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
        const aspectRatio = episode.aspectRatio || "16:9";
        const styleContext = getStyleContext(episode);
        const consistencyProfile = getConsistencyProfile(episode.stylePreset);

        // Parse skipConsistencyCheck from task metadata, defaulting to episode-level setting
        let skipConsistencyCheck = episode.skipConsistencyCheck ?? true;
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
        for (const char of episode.characters as any[]) {
            const confirmedImages = char.referenceImages?.filter((img: any) => img.isConfirmed && img.imageUrl) || [];

            if (confirmedImages.length > 0) {
                const imagesData: { data: string; type: string }[] = [];

                for (const img of confirmedImages) {
                    const data = await loadImageAsBase64(img.imageUrl);
                    if (data) {
                        imagesData.push({
                            data,
                            type: img.imageType || "sheet" // Default to sheet if unspecified
                        });
                    }
                }

                if (imagesData.length > 0) {
                    allCharacterRefs.push({
                        name: char.name,
                        referenceImages: imagesData,
                        isMain: char.isMain,
                    });
                }
            }
        }
        console.log(`[panelQueue] Collected ${allCharacterRefs.length} character reference(s) for multi-character consistency`);

        // High-fidelity options (can be extended to read from episode settings)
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

        // Parse sanitization configs
        let episodeSanitizationConfig: EpisodeSanitizationConfig | null = null;
        let seriesSanitizationConfig: SeriesSanitizationConfig | null = null;

        if ((episode as any).sanitizationConfig) {
            try {
                const configStr = typeof (episode as any).sanitizationConfig === "string"
                    ? (episode as any).sanitizationConfig
                    : JSON.stringify((episode as any).sanitizationConfig);
                episodeSanitizationConfig = JSON.parse(configStr) as EpisodeSanitizationConfig;
            } catch {
                console.warn("[panelQueue] Failed to parse episode sanitizationConfig");
            }
        }

        if ((episode.series as any)?.sanitizationConfig) {
            try {
                const configStr = typeof (episode.series as any).sanitizationConfig === "string"
                    ? (episode.series as any).sanitizationConfig
                    : JSON.stringify((episode.series as any).sanitizationConfig);
                seriesSanitizationConfig = JSON.parse(configStr) as SeriesSanitizationConfig;
            } catch {
                console.warn("[panelQueue] Failed to parse series sanitizationConfig");
            }
        }

        let previousPanelData: string | undefined;

        // Execute Generation
        const { result } = await processSinglePanel(
            panel as unknown as PanelWithScene, // Type assertion if needed or fix usage
            episode.id,
            styleContext,
            consistencyProfile,
            referenceImageData,
            characterDescription,
            aspectRatio,
            previousPanelData,
            episode.panels as unknown as PanelWithScene[],
            episode.globalNegativePrompt,
            skipConsistencyCheck,
            allCharacterRefs.length > 0 ? allCharacterRefs : null,
            highFidelityOptions,
            episode.imageGenModel,
            {
                episode: episodeSanitizationConfig,
                series: seriesSanitizationConfig,
            }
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
                episodeId: episode.id,
                status: "SUCCEEDED",
                progress: 100,
                resultUrl: result.imageUrl,
            });

            emitPanelUpdate({
                panelId: panel.id,
                episodeId: episode.id,
                status: "APPROVED",
                imageUrl: result.imageUrl,
            });

            // Thumbnail check
            if (result.imageUrl && !episode.thumbnailUrl) {
                const thumbnailUrl = await generateEpisodeThumbnail(episode.id, result.imageUrl);
                if (thumbnailUrl) {
                    await prisma.episode.update({
                        where: { id: episode.id },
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
                episodeId: episode.id,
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
                    episodeId: episode.id,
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
            episodeId: task.episodeId,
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
                episodeId: task.episodeId,
                status: "FAILED",
                errorMessage
            });
        }

        return { taskId: task.id, status: "FAILED", error: errorMessage, updated: true };
    }
}
