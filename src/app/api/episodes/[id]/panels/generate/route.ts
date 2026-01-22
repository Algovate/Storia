import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { z } from "zod";
import type { Panel } from "@prisma/client";
import { AsyncTaskType } from "@prisma/client";
import { getEpisodeId, handleApiError, successResponse, notFoundResponse, badRequestResponse } from "@/lib/api/utils";
import {
    loadImageAsBase64,
    type CharacterWithRef,
    type PanelWithScene,
} from "@/lib/panels/generation";
import { emitBatchProgress } from "@/lib/ws";
import { getStyleContext } from "@/lib/style/composer";
import { RepresentationType } from "@/lib/style/profiles";
import { referenceImagesQuery, sceneReferenceImageSelect } from "@/lib/infra/queryBuilders";

const generatePanelSchema = z.object({
    panelId: z.string().optional(),
    generateAll: z.boolean().optional(),
    skipConsistencyCheck: z.boolean().optional(),
    dryRun: z.boolean().optional(),
    customPrompt: z.string().optional(),
    customReferenceImages: z.array(z.object({
        data: z.string(), // URL or base64 
        mimeType: z.string().optional(),
        label: z.string().optional()
    })).optional()
});

// POST /api/episodes/[id]/panels/generate - Generate panel images (Async)
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);
        const body = await request.json();

        // Validate request body
        let panelId: string | undefined;
        let generateAll: boolean | undefined;
        let skipConsistencyCheck: boolean | undefined;
        let dryRun: boolean | undefined;
        let customPrompt: string | undefined;
        let customReferenceImages: Array<{ data: string; mimeType?: string; label?: string }> | undefined;

        try {
            const parsed = generatePanelSchema.parse(body);
            panelId = parsed.panelId;
            generateAll = parsed.generateAll;
            skipConsistencyCheck = parsed.skipConsistencyCheck;
            dryRun = parsed.dryRun;
            customPrompt = parsed.customPrompt;
            customReferenceImages = parsed.customReferenceImages;
        } catch (validationError) {
            console.error(`[panels/generate] Validation error for episode ${episodeId}:`, validationError);
            if (validationError instanceof z.ZodError) {
                return badRequestResponse(`Invalid request: ${validationError.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', ')}`);
            }
            throw validationError;
        }

        // Get episode with characters and panels
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                characters: {
                    include: {
                        referenceImages: referenceImagesQuery(),
                    },
                },
                series: true,
                panels: {
                    orderBy: { order: "asc" },
                    include: {
                        scene: {
                            include: {
                                referenceImage: {
                                    select: sceneReferenceImageSelect,
                                },
                                episodeLocation: {
                                    select: {
                                        id: true,
                                        name: true,
                                        setting: true,
                                        imageUrl: true,
                                    }
                                },
                                items: true,
                            }
                        },
                        items: true,
                        seriesItem: true,
                    },
                },
            },
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }

        // Validate main character and reference image
        const mainCharacter = (episode.characters as CharacterWithRef[]).find((c) => c.isMain);

        if (!mainCharacter) {
            return badRequestResponse("未找到主角。请先设置一个主角。");
        }

        // Find confirmed reference image (prioritize portrait, then sheet, then any confirmed)
        const confirmedImages = mainCharacter.referenceImages?.filter(img => img.isConfirmed) || [];
        const selectedImage =
            confirmedImages.find(img => img.imageType === "portrait") ||
            confirmedImages.find(img => img.imageType === "sheet") ||
            confirmedImages[0];

        if (!selectedImage) {
            return badRequestResponse("主角参考图未确认。请先确认参考图再生成分镜。");
        }

        // Load reference image (Fast validation check before creating tasks)
        const referenceImageData = await loadImageAsBase64(selectedImage.imageUrl);
        if (!referenceImageData) {
            return badRequestResponse("加载主角参考图失败。请检查图片文件是否存在。");
        }

        // Determine panels to generate
        const allPanels = episode.panels as PanelWithScene[];
        const panelsToGenerate = determinePanelsToGenerate(allPanels, panelId, generateAll);

        if (panelsToGenerate.length === 0) {
            return badRequestResponse(buildNoPanelsMessage(episode.panels as Panel[], panelId, generateAll));
        }

        // --- DRY RUN LOGIC START ---
        if (dryRun) {
            if (panelsToGenerate.length > 1) {
                return badRequestResponse("Dry run only supports generating one panel at a time.");
            }
            const panel = panelsToGenerate[0];
            const { preparePanelGenerationContext } = await import("@/lib/ai/imageGenerator");

            // 1. Resolve Style Context
            const styleContext = getStyleContext({
                ...episode,
                representationType: episode.representationType as RepresentationType,
                series: episode.series
            });

            // 2. Resolve Character References (Using URLs for preview speed)
            const allCharacterRefs = (episode.characters as CharacterWithRef[]).map(c => ({
                name: c.name,
                referenceImages: c.referenceImages?.map(img => ({
                    data: img.imageUrl, // Pass URL
                    type: img.imageType, // 'portrait' | 'sheet'
                    label: `${c.name} - ${img.imageType}`
                })) || [],
                isMain: c.isMain
            }));

            // 3. Identify Characters On Screen (Heuristic)
            const combinText = `${panel.action || ""} ${panel.dialogue || ""} ${panel.narration || ""}`;
            const charactersOnScreen = (episode.characters as CharacterWithRef[])
                .filter(c => combinText.includes(c.name))
                .map(c => c.name);

            // Fallback: If no known characters found but Main Char exists, include Main Char
            if (charactersOnScreen.length === 0 && mainCharacter) {
                charactersOnScreen.push(mainCharacter.name);
            }

            // 4. Resolve Scene Context
            const sceneContext = panel.scene?.episodeLocation ? {
                name: panel.scene.episodeLocation.name,
                setting: panel.scene.episodeLocation.setting,
                visuals: null
            } as any : null;

            // 4.5. Resolve Scene Reference Image (with fallback to episodeLocation)
            // IMPORTANT: Dry Run must match actual generation logic exactly
            // Priority: 1. SceneReferenceImage (must be confirmed) > 2. EpisodeLocation.imageUrl
            // This ensures Dry Run accurately reflects what will be used in actual generation
            let sceneReferenceImageUrl: string | undefined;
            const sceneName = panel.scene?.name || (panel.scene ? `Scene #${panel.scene.order + 1}` : 'unknown');
            
            // Match the exact logic from processSinglePanel (lines 461-479)
            if (panel.scene?.referenceImage?.imageUrl && panel.scene.referenceImage.isConfirmed) {
                sceneReferenceImageUrl = panel.scene.referenceImage.imageUrl;
                console.log(`[panels/generate] [DRY RUN] Using confirmed scene-specific reference image for panel ${panel.id} (scene: "${sceneName}", URL: ${sceneReferenceImageUrl})`);
            } else if (panel.scene?.referenceImage?.imageUrl && !panel.scene.referenceImage.isConfirmed) {
                // Scene reference image exists but is not confirmed - will not be used, try fallback
                console.log(`[panels/generate] [DRY RUN] Scene reference image exists but is not confirmed for panel ${panel.id} (scene: "${sceneName}") - will not be used, trying episodeLocation fallback`);
                if (panel.scene?.episodeLocation?.imageUrl) {
                    sceneReferenceImageUrl = panel.scene.episodeLocation.imageUrl;
                    const locationName = panel.scene.episodeLocation.name || panel.scene.episodeLocation.setting || 'location';
                    console.log(`[panels/generate] [DRY RUN] Using episode location reference image for panel ${panel.id} (location: "${locationName}", URL: ${sceneReferenceImageUrl})`);
                } else {
                    console.log(`[panels/generate] [DRY RUN] No scene reference image available for panel ${panel.id} (scene: "${sceneName}") - SceneReferenceImage is unconfirmed and no EpisodeLocation.imageUrl`);
                }
            } else if (panel.scene?.episodeLocation?.imageUrl) {
                sceneReferenceImageUrl = panel.scene.episodeLocation.imageUrl;
                const locationName = panel.scene.episodeLocation.name || panel.scene.episodeLocation.setting || 'location';
                console.log(`[panels/generate] [DRY RUN] Using episode location reference image for panel ${panel.id} (scene: "${sceneName}", location: "${locationName}", URL: ${sceneReferenceImageUrl})`);
            } else {
                // No scene reference image available - provide detailed diagnostics
                if (!panel.scene) {
                    console.log(`[panels/generate] [DRY RUN] Panel ${panel.id} has no scene - no scene reference image available`);
                } else if (!panel.scene.referenceImage && !panel.scene.episodeLocation) {
                    console.log(`[panels/generate] [DRY RUN] No scene reference image for panel ${panel.id} (scene: "${sceneName}") - scene has no SceneReferenceImage and is not linked to an EpisodeLocation`);
                } else if (!panel.scene.episodeLocation) {
                    console.log(`[panels/generate] [DRY RUN] No scene reference image for panel ${panel.id} (scene: "${sceneName}") - scene is not linked to an EpisodeLocation`);
                } else if (!panel.scene.episodeLocation.imageUrl) {
                    const locationName = panel.scene.episodeLocation.name || panel.scene.episodeLocation.setting || 'location';
                    console.log(`[panels/generate] [DRY RUN] No scene reference image for panel ${panel.id} (scene: "${sceneName}") - linked location "${locationName}" has no imageUrl`);
                }
            }

            // 5. Resolve Action Semantic
            const actionSemantic = panel.actionSemantic ? JSON.parse(panel.actionSemantic as string) : null;

            // 6. Resolve Item Contexts
            const itemContexts: Array<{ name: string; description: string; referenceImage?: string }> = [];

            // Process Series Item
            if (panel.seriesItem) {
                itemContexts.push({
                    name: panel.seriesItem.name,
                    description: panel.seriesItem.description || "",
                    referenceImage: panel.seriesItem.imageUrl || undefined
                });
            }

            // Process Episode Items
            if (panel.items && panel.items.length > 0) {
                for (const item of panel.items) {
                    if (panel.seriesItem && item.id === panel.seriesItem.id) continue;

                    itemContexts.push({
                        name: item.name,
                        description: item.description || "",
                        referenceImage: item.imageUrl || undefined
                    });
                }
            }

            // Scene Items
            if (panel.scene?.items && panel.scene.items.length > 0) {
                for (const item of panel.scene.items) {
                    // Check duplicates using ID if possible, or name/logic. 
                    // Note: 'item' here is EpisodeItem. panel.items elements are EpisodeItem.
                    // We need to cast panel.items elements to access ID if they are basic types, 
                    // but they should be full objects from include.
                    const alreadyIncluded = panel.items?.some((pi: any) => pi.id === item.id) || (panel.seriesItem?.id === item.id);
                    if (alreadyIncluded) continue;

                    itemContexts.push({
                        name: item.name,
                        description: item.description || "",
                        referenceImage: item.imageUrl || undefined
                    });
                }
            }

            // 6. Generate Prompt Context
            const result = await preparePanelGenerationContext(
                panel.action || "",
                panel.emotion || null,
                panel.cameraType || null,
                panel.cameraAngle || null,
                panel.dialogue || null,
                (panel as any).characterDescription || "",
                selectedImage.imageUrl, // referenceImageData (Main Legacy fallback)
                sceneReferenceImageUrl, // sceneReferenceImageData (with fallback to episodeLocation)
                undefined, // prevPanel (Skip for speed)
                actionSemantic,
                styleContext,
                episode.aspectRatio || (episode.series as any)?.aspectRatio,
                panel.narration || null,
                episode.globalNegativePrompt || null,
                null, // promptConstraints
                null, // characterConstraints
                charactersOnScreen,
                allCharacterRefs,
                episode.imageGenModel || (episode.series as any)?.defaultImageModel || "flux-pro-1.1",
                sceneContext,
                itemContexts
            );

            return successResponse({
                dryRun: true,
                ...result
            });
        }
        // --- DRY RUN LOGIC END ---

        // Update episode status
        await prisma.episode.update({
            where: { id: episodeId },
            data: { status: "GENERATING" },
        });

        const episodeSkipConsistencyCheck = (episode as typeof episode & { skipConsistencyCheck?: boolean }).skipConsistencyCheck;
        const resolvedSkipConsistencyCheck = skipConsistencyCheck ?? episodeSkipConsistencyCheck ?? true;

        // Create tasks for each panel
        const taskResults = [];
        let createdCount = 0;

        console.log(`[panels/generate] Queuing async generation for episode ${episodeId}: ${panelsToGenerate.length} panel(s)`);

        for (let i = 0; i < panelsToGenerate.length; i++) {
            const panel = panelsToGenerate[i];

            // Emit initial batch progress
            emitBatchProgress({
                episodeId,
                current: i,
                total: panelsToGenerate.length,
                type: "image",
                currentPanelOrder: panel.order + 1,
            });

            try {
                // Create AsyncTask
                const task = await prisma.asyncTask.create({
                    data: {
                        episodeId,
                        panelId: panel.id,
                        type: AsyncTaskType.PANEL_GENERATION,
                        status: "PENDING",
                        progress: 0,
                        metadata: JSON.stringify({
                            action: panel.action,
                            order: panel.order,
                            skipConsistencyCheck: resolvedSkipConsistencyCheck,
                            customPrompt,
                            customReferenceImages
                        })
                    }
                });

                taskResults.push({
                    panelId: panel.id,
                    taskId: task.id,
                    status: "PENDING"
                });
                createdCount++;

            } catch (e) {
                console.error(`Failed to create async task for panel ${panel.id}:`, e);
                taskResults.push({
                    panelId: panel.id,
                    status: "FAILED",
                    errorMessage: "创建任务失败"
                });
            }
        }

        return successResponse({
            results: taskResults,
            message: `Queued ${createdCount} panel generation tasks`,
            queued: createdCount
        }, 202);

    } catch (error) {
        return handleApiError(error, "generate panels");
    }
}

// Helper: Determine which panels to generate
function determinePanelsToGenerate(
    panels: PanelWithScene[],
    panelId?: string,
    generateAll?: boolean
): PanelWithScene[] {
    if (panelId) {
        return panels.filter((p) => p.id === panelId);
    }
    if (generateAll) {
        return panels;
    }
    return panels.filter((p) => p.status === "PENDING").slice(0, 1);
}

// Helper: Build error message for no panels
function buildNoPanelsMessage(
    panels: Panel[],
    panelId?: string,
    generateAll?: boolean
): string {
    const total = panels.length;
    const pending = panels.filter((p) => p.status === "PENDING").length;
    const approved = panels.filter((p) => p.status === "APPROVED").length;

    console.error(`[panels/generate] No panels to generate. Total: ${total}, Pending: ${pending}, Approved: ${approved}`);

    if (panelId) {
        return `Panel ${panelId} not found.`;
    }
    if (generateAll) {
        return `All panels are already approved.`;
    }
    return `No pending panels available.`;
}
