import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { z } from "zod";
import type { Panel } from "@prisma/client";
import { AsyncTaskType } from "@prisma/client";
import { getEpisodeId, handleApiError, successResponse, notFoundResponse, badRequestResponse } from "@/lib/api/utils";
import {
    type CharacterWithRef,
    type PanelWithScene,
} from "@/lib/panels/generation";
import {
    loadImageAsBase64,
} from "@/lib/panels/serverUtils";
import { emitBatchProgress } from "@/lib/ws";
import { getStyleContext } from "@/lib/style/composer";
import { RepresentationType } from "@/lib/style/profiles";
import { sceneReferenceImageSelect } from "@/lib/infra/queryBuilders";
import type { CharacterReferenceInput } from "@/lib/ai/imageGenerator";
import { identifyCharactersOnScreen } from "@/lib/characters/utils";

/**
 * Check for missing scene and item references in panels
 */
function checkMissingReferences(panels: PanelWithScene[]): {
    scenes: string[];
    items: string[];
} {
    const scenesWithoutRefs = new Set<string>();
    const itemsWithoutRefs = new Set<string>();

    for (const panel of panels) {
        // Check scene reference
        if (panel.scene) {
            const hasSceneRef =
                panel.scene.referenceImage?.isConfirmed ||
                panel.scene.episodeLocation?.imageUrl;
            if (!hasSceneRef) {
                scenesWithoutRefs.add(panel.scene.id);
            }
        }

        // Check item references
        if (panel.items && panel.items.length > 0) {
            for (const item of panel.items) {
                if (!item.imageUrl) {
                    itemsWithoutRefs.add(item.id);
                }
            }
        }
    }

    return {
        scenes: Array.from(scenesWithoutRefs),
        items: Array.from(itemsWithoutRefs),
    };
}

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
                        defaultForm: true,
                        forms: {
                            orderBy: [
                                { order: "asc" },
                                { name: "asc" },
                            ],
                        }
                    } as any,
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
            console.warn(`[panels/generate] No main character found for episode ${episodeId}`);
            return badRequestResponse("无法生成：当前还没有设置主角。请前往角色列表，将一位主要角色设为「主角」及其形象。");
        }

        // Find confirmed reference image (prioritize portrait, then sheet, then any confirmed)
        // Check defaultForm images
        // Find confirmed reference image (prioritize sheet/face/three-view)
        // Check defaultForm images from direct fields
        let selectedImageUrl: string | undefined;
        const df = mainCharacter.defaultForm as any;
        if (df) {
            selectedImageUrl = df.faceSheetImageUrl || df.threeViewImageUrl || df.actionPoseImageUrl || df.outfitDesignImageUrl;
        }

        if (!selectedImageUrl) {
            console.warn(`[panels/generate] Main character '${mainCharacter.name}' has no confirmed reference image`);
            return badRequestResponse("无法生成：主角还没有确认形象。请在角色列表中，找到一张满意的参考图并点击「确认」按钮。");
        }

        // Load reference image (Fast validation check before creating tasks)
        const referenceImageData = await loadImageAsBase64(selectedImageUrl);
        if (!referenceImageData) {
            console.error(`[panels/generate] Failed to load reference image for main character '${mainCharacter.name}' from URL: ${selectedImageUrl}`);
            return badRequestResponse("无法生成：读取主角参考图失败，请尝试重新上传或选择其他图片。");
        }

        // Determine panels to generate
        const allPanels = episode.panels as PanelWithScene[];
        const panelsToGenerate = determinePanelsToGenerate(allPanels, panelId, generateAll);

        // Check for missing references (warn but don't block)
        const missingRefs = checkMissingReferences(panelsToGenerate);
        if (missingRefs.scenes.length > 0 || missingRefs.items.length > 0) {
            const warnings: string[] = [];
            if (missingRefs.scenes.length > 0) {
                warnings.push(`${missingRefs.scenes.length} 个场景缺少参考图`);
            }
            if (missingRefs.items.length > 0) {
                warnings.push(`${missingRefs.items.length} 个物品缺少参考图`);
            }
            // Log warning but don't block generation
            console.warn(
                `[panels/generate] Missing references: ${warnings.join("、")}. Generation will proceed but visual consistency may be affected.`
            );
        }

        if (panelsToGenerate.length === 0) {
            const msg = buildNoPanelsMessage(episode.panels as Panel[], panelId, generateAll);
            console.warn(`[panels/generate] ${msg}`);
            return badRequestResponse(msg);
        }

        // --- DRY RUN LOGIC START ---
        if (dryRun) {
            if (panelsToGenerate.length > 1) {
                return badRequestResponse("预览模式每次只能生成一个分镜。");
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
            const { parseCharacterForms } = await import("@/lib/characters/forms");
            const characterForms = parseCharacterForms(panel.characterConstraints);

            const allCharacterRefs = (episode.characters as CharacterWithRef[]).map(c => {
                // Get character-level reference images from defaultForm
                const df = c.defaultForm as any;
                const charImages: any[] = [];
                if (df) {
                    if (df.faceSheetImageUrl) charImages.push({ data: df.faceSheetImageUrl, type: 'sheet', label: `${c.name} - face` });
                    if (df.threeViewImageUrl) charImages.push({ data: df.threeViewImageUrl, type: 'three_view', label: `${c.name} - three_view` });
                    if (df.itemDesignImageUrl) charImages.push({ data: df.itemDesignImageUrl, type: 'item_design', label: `${c.name} - items` });
                    if (df.actionPoseImageUrl) charImages.push({ data: df.actionPoseImageUrl, type: 'action_pose', label: `${c.name} - action` });
                    if (df.outfitDesignImageUrl) charImages.push({ data: df.outfitDesignImageUrl, type: 'outfit_design', label: `${c.name} - outfit` });
                }

                // Collect forms data if available (using URLs for preview speed)
                const formsData: Array<{
                    name: string;
                    appearance: string;
                    clothing: string;
                    colors: string;
                    referenceImages: Array<{ data: string; type: string; label: string }>;
                }> = [];

                if (c.forms && c.forms.length > 0) {
                    for (const form of c.forms) {
                        const f = form as any;
                        const formImages: any[] = [];
                        if (f.faceSheetImageUrl) formImages.push({ data: f.faceSheetImageUrl, type: 'sheet', label: `${c.name} - ${form.name} - face` });
                        if (f.threeViewImageUrl) formImages.push({ data: f.threeViewImageUrl, type: 'three_view', label: `${c.name} - ${form.name} - three_view` });
                        if (f.itemDesignImageUrl) formImages.push({ data: f.itemDesignImageUrl, type: 'item_design', label: `${c.name} - ${form.name} - items` });
                        if (f.actionPoseImageUrl) formImages.push({ data: f.actionPoseImageUrl, type: 'action_pose', label: `${c.name} - ${form.name} - action` });
                        if (f.outfitDesignImageUrl) formImages.push({ data: f.outfitDesignImageUrl, type: 'outfit_design', label: `${c.name} - ${form.name} - outfit` });

                        formsData.push({
                            name: form.name,
                            appearance: form.appearance,
                            clothing: form.clothing,
                            colors: form.colors,
                            referenceImages: formImages,
                        });
                    }
                }

                return {
                    name: c.name,
                    referenceImages: charImages,
                    isMain: c.isMain,
                    forms: formsData.length > 0 ? formsData : undefined,
                    defaultForm: df ? {
                        appearance: df.appearance || c.appearance,
                        clothing: df.clothing || c.clothing,
                        colors: df.colors || c.colors,
                        referenceImages: charImages,
                    } : undefined
                } as CharacterReferenceInput;
            });

            // 3. Identify Characters On Screen
            const identifiedChars = identifyCharactersOnScreen(
                {
                    action: panel.action,
                    dialogue: panel.dialogue,
                    narration: panel.narration,
                    charactersOnScreen: panel.charactersOnScreen
                },
                episode.characters as CharacterWithRef[]
            );

            const charactersOnScreen = identifiedChars.map(c => c.name);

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
            } else if (panel.scene?.referenceImage?.imageUrl && !panel.scene.referenceImage.isConfirmed) {
                // Scene reference image exists but is not confirmed - will not be used, try fallback
                if (panel.scene?.episodeLocation?.imageUrl) {
                    sceneReferenceImageUrl = panel.scene.episodeLocation.imageUrl;
                }
            } else if (panel.scene?.episodeLocation?.imageUrl) {
                sceneReferenceImageUrl = panel.scene.episodeLocation.imageUrl;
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

            // 6. Parse character constraints (including characterForms)
            const { parseCharacterConstraints } = await import("@/lib/characters/forms");
            const parsedCharacterConstraints = parseCharacterConstraints(panel.characterConstraints);

            // 7. Generate Prompt Context
            // Use startFrameDescription for image generation (static scene), consistent with generation.ts
            // Strict Validation: startFrameDescription must be present
            if (!panel.startFrameDescription) {
                return badRequestResponse("无法生成预览：缺少首帧静态画面描述 (startFrameDescription)。请先运行剧本解析或手动填写该字段。");
            }

            const result = await preparePanelGenerationContext(
                panel.startFrameDescription,
                panel.emotion || null,
                panel.cameraType || null,
                panel.cameraAngle || null,
                panel.dialogue || null,
                (panel as any).characterDescription || "",
                selectedImageUrl, // referenceImageData (Main Legacy fallback)
                sceneReferenceImageUrl, // sceneReferenceImageData (with fallback to episodeLocation)
                undefined, // prevPanel (Skip for speed)
                actionSemantic,
                styleContext,
                episode.aspectRatio || (episode.series as any)?.aspectRatio,
                panel.narration || null,
                episode.globalNegativePrompt || null,
                null, // promptConstraints
                parsedCharacterConstraints, // characterConstraints (includes characterForms)
                charactersOnScreen,
                allCharacterRefs,
                episode.imageGenModel || (episode.series as any)?.defaultImageModel || "flux-pro-1.1",
                sceneContext,
                itemContexts
            );

            return successResponse({
                dryRun: true,
                ...result,
                mediaType: 'image' as const,
                metadata: {
                    episodeTitle: episode.name,
                    panelOrder: panel.order + 1,
                    panelAction: panel.action || undefined,
                    sceneNumber: panel.scene?.order !== undefined ? panel.scene.order + 1 : undefined,
                    sceneName: panel.scene?.name || panel.scene?.episodeLocation?.name || undefined,
                    totalPanels: episode.panels.length,
                    generationType: '图像生成',
                }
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
        return `找不到指定的分镜 (ID: ${panelId})。`;
    }
    if (generateAll) {
        return `所有分镜都已经生成完毕了。`;
    }
    return `没有需要生成的分镜。请检查是否所有分镜都已经生成完成。`;
}
