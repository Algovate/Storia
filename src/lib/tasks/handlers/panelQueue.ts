import prisma from "@/lib/infra/db";
import {
    defaultFormQuery,
    sceneReferenceImageSelect,
} from "@/lib/infra/queryBuilders";
import { AsyncTask, PanelStatus, Episode } from "@prisma/client";
import type { EpisodeSanitizationConfig, SeriesSanitizationConfig } from "@/types/episode";
import {
    processSinglePanel,
    generateEpisodeThumbnail,
    type PanelWithScene
} from "@/lib/panels/generation";
import { loadImageAsBase64 } from "@/lib/panels/serverUtils";
import { type CharacterReferenceInput, type HighFidelityOptions } from "@/lib/ai/imageGenerator";
import { getConsistencyProfile } from "@/lib/style/consistencyProfiles";
import { getStyleContext } from "@/lib/style/composer";
import { emitTaskUpdate, emitPanelUpdate } from "@/lib/ws";
import { claimAsyncTask } from "@/lib/tasks/handlers/taskClaim";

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
                        styleLocks: true, // Added: support for style locks
                        stylePreset: true, // Added: needed for style context resolution
                        styleDetail: true, // Added: needed for style context resolution
                        cinematicStyle: true, // Added: needed for style context resolution
                        toneGuideline: true, // Added: needed for style context resolution
                    },
                },
                characters: {
                    include: {
                        defaultForm: defaultFormQuery(),
                        forms: {
                            orderBy: [
                                { order: "asc" },
                                { name: "asc" },
                            ],
                        },
                    } as any,
                },
                panels: {
                    orderBy: { order: "asc" },
                    include: {
                        scene: {
                            include: {
                                referenceImage: {
                                    select: sceneReferenceImageSelect,
                                },
                                episodeLocation: true,
                            },
                        },
                    },
                }
            },
        });

        // Type assertion to include imageGenModel and skipConsistencyCheck (added to schema)
        const episode = episodeRaw as any;

        const panel = await prisma.panel.findUnique({
            where: { id: task.panelId },
            include: {
                scene: {
                    include: {
                        referenceImage: {
                            select: sceneReferenceImageSelect,
                        },
                        episodeLocation: true,
                        items: true,
                    },
                },
                items: true,
                seriesItem: true
            }
        });

        if (!episode || !panel) {
            throw new Error("Episode or Panel not found");
        }

        // Validate Main Character
        const mainCharacter = episode.characters.find((c: any) => c.isMain);
        const defaultForm = mainCharacter?.defaultForm;

        // Check if any of the new direct URL fields are populated
        // We consider the character ready for generation if at least one reference image exists
        const hasReferenceImage = defaultForm && (
            !!defaultForm.faceSheetImageUrl ||
            !!defaultForm.threeViewImageUrl ||
            !!defaultForm.itemDesignImageUrl ||
            !!defaultForm.outfitDesignImageUrl ||
            !!defaultForm.actionPoseImageUrl
        );

        if (!mainCharacter || !hasReferenceImage) {
            // Check if we can proceed without main character images if specific constraints allow it?
            // For now, keep throwing error to be safe.
            throw new Error("Main character reference image missing");
        }

        // Use the first available image as primary for consistency check (prioritizing face/sheet)
        const primaryImageUrl = defaultForm?.faceSheetImageUrl ||
            defaultForm?.threeViewImageUrl ||
            defaultForm?.actionPoseImageUrl ||
            defaultForm?.outfitDesignImageUrl ||
            defaultForm?.itemDesignImageUrl;

        if (!primaryImageUrl) {
            // Should not happen given hasReferenceImage check
            throw new Error("No primary reference image available");
        }

        const referenceImageData = await loadImageAsBase64(primaryImageUrl);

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
        let customPrompt: string | undefined;
        let customReferenceImagesInput: Array<{ data: string; mimeType?: string; label?: string }> | undefined;

        if (task.metadata) {
            try {
                const metadata = typeof task.metadata === 'string' ? JSON.parse(task.metadata) : task.metadata;
                if (metadata.skipConsistencyCheck !== undefined) {
                    skipConsistencyCheck = metadata.skipConsistencyCheck === true;
                }
                customPrompt = metadata.customPrompt;
                customReferenceImagesInput = metadata.customReferenceImages;
            } catch {
                // Ignore parse error
            }
        }

        // Parse character forms mapping from panel constraints
        const { parseCharacterForms, buildAllFormsData } = await import("@/lib/characters/forms");
        const characterForms = parseCharacterForms(panel.characterConstraints);

        // Collect all character reference images for multi-character consistency
        // Nano Banana Pro supports up to 5 human reference images
        const allCharacterRefs: CharacterReferenceInput[] = [];
        for (const char of episode.characters) {
            const form = char.defaultForm;
            const imagesData: { data: string; type: string; label?: string }[] = [];

            // Load images from direct fields (new schema)
            const imageFieldMap: { field: string | null | undefined; type: string; label: string }[] = [
                { field: form?.threeViewImageUrl, type: "three_view", label: "three-view" },
                { field: form?.faceSheetImageUrl, type: "sheet", label: "face sheet" },
                { field: form?.itemDesignImageUrl, type: "item_design", label: "items" },
                { field: form?.actionPoseImageUrl, type: "action_pose", label: "action" },
                { field: form?.outfitDesignImageUrl, type: "outfit_design", label: "outfit" },
            ];

            for (const { field: imageUrl, type, label } of imageFieldMap) {
                if (imageUrl) {
                    const data = await loadImageAsBase64(imageUrl);
                    if (data) {
                        imagesData.push({ data, type, label });
                    }
                }
            }

            // Build forms data using utility function
            const formsData = await buildAllFormsData(char, async (url: string) => {
                const result = await loadImageAsBase64(url);
                return result || null;
            });

            // Only add character if it has images (either character-level or form-level)
            if (imagesData.length > 0 || formsData.length > 0) {
                allCharacterRefs.push({
                    name: char.name,
                    referenceImages: imagesData,
                    isMain: char.isMain,
                    forms: formsData.length > 0 ? formsData : undefined,
                    defaultForm: form ? {
                        appearance: form.appearance || char.appearance || "",
                        clothing: form.clothing || char.clothing || "",
                        colors: form.colors || char.colors || "",
                        referenceImages: imagesData,
                    } : undefined
                });
            }
        }
        console.log(`[panelQueue] Collected ${allCharacterRefs.length} character reference(s) for multi-character consistency${characterForms ? ` with ${Object.keys(characterForms).length} form mapping(s)` : ""}`);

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

        if ((episode as unknown as { sanitizationConfig: unknown }).sanitizationConfig) {
            try {
                const configVal = (episode as unknown as { sanitizationConfig: unknown }).sanitizationConfig;
                const configStr = typeof configVal === "string"
                    ? configVal
                    : JSON.stringify(configVal);
                episodeSanitizationConfig = JSON.parse(configStr) as EpisodeSanitizationConfig;
            } catch {
                console.warn("[panelQueue] Failed to parse episode sanitizationConfig");
            }
        }

        if ((episode.series as unknown as { sanitizationConfig: unknown })?.sanitizationConfig) {
            try {
                const configVal = (episode.series as unknown as { sanitizationConfig: unknown }).sanitizationConfig;
                const configStr = typeof configVal === "string"
                    ? configVal
                    : JSON.stringify(configVal);
                seriesSanitizationConfig = JSON.parse(configStr) as SeriesSanitizationConfig;
            } catch {
                console.warn("[panelQueue] Failed to parse series sanitizationConfig");
            }
        }

        let previousPanelData: string | undefined;

        // Process Custom Reference Images (Overrides)
        let overrideReferenceImages: Array<{ data: string; mimeType: string; label: string }> | undefined;
        if (customReferenceImagesInput && customReferenceImagesInput.length > 0) {
            overrideReferenceImages = [];
            for (const img of customReferenceImagesInput) {
                // Determine if data is URL or Base64
                // Dialog sends them as they are (URLs usually).
                let data = img.data;
                // If it's a URL (http/blob/relative), load it.
                if (data.startsWith('http') || data.startsWith('/') || data.startsWith('blob:')) {
                    const loaded = await loadImageAsBase64(data);
                    if (loaded) data = loaded;
                }

                overrideReferenceImages.push({
                    data,
                    mimeType: img.mimeType || "image/png",
                    label: img.label || "reference"
                });
            }
        }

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
            // Priority: Panel.imageGenModel > Episode.imageGenModel > Series default
            panel.imageGenModel || episode.imageGenModel || (episode.series as any)?.imageGenModel,
            {
                episode: episodeSanitizationConfig,
                series: seriesSanitizationConfig,
            },
            {
                prompt: customPrompt,
                referenceImages: overrideReferenceImages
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
