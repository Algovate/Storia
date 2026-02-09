import type { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { badRequestResponse, getRouteParams, handleApiError, successResponse, notFoundResponse } from "@/lib/api/utils";
import { generateShotTimelinePlan } from "@/lib/ai/shotTimelinePlanner";
import { formatShotTimeline } from "@/lib/video/shotTimelineFormatter";
import { generateTimelineGridDirectly } from "@/lib/image/keyframeGrid";
import type { ShotTimelinePlan } from "@/types/keyframes";
import { collectPanelReferenceImages } from "@/lib/video/referenceCollector";
import { getStyleContext } from "@/lib/style/composer";
import { saveImageToFile } from "@/lib/image/operations";
import { getSceneLocationSetting } from "@/lib/scene/utils";
import { buildReferenceImages } from "@/lib/cli/actions/generateGrid";
import type { PanelWithRelations, EpisodeWithRelations } from "@/lib/video/referenceCollector";
import { requireEpisodeOwnership } from "@/lib/auth/utils";

/**
 * POST /api/episodes/[id]/panels/[panelId]/shot-timeline
 * Generate Shot Timeline plan for a panel
 */
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: episodeId, panelId } = await getRouteParams(params);
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof Response) return authResult;

        // Get panel with relations
        const panel = await prisma.panel.findFirst({
            where: { id: panelId, episodeId },
            include: {
                scene: {
                    include: {
                        episodeLocation: true,
                        items: true,
                    }
                },
                items: true,
            }
        });

        if (!panel) {
            return notFoundResponse("Panel");
        }

        // Get episode with characters
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                characters: {
                    include: {
                        defaultForm: true,
                        seriesCharacter: true,
                    } as any
                },
                series: true,
            }
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }

        // Parse body early so we can control plan/grid generation independently
        const body = await request.json().catch(() => ({}));

        // New options (preferred)
        const explicitGeneratePlan = typeof body.generatePlan === "boolean" ? body.generatePlan : undefined;
        const explicitGenerateGrid = typeof body.generateGrid === "boolean" ? body.generateGrid : undefined;
        const explicitSavePlan = typeof body.savePlan === "boolean" ? body.savePlan : undefined;
        const explicitSaveGrid = typeof body.saveGrid === "boolean" ? body.saveGrid : undefined;
        const explicitAsyncGrid = typeof body.asyncGrid === "boolean" ? body.asyncGrid : undefined;

        // Legacy option (backward compatibility)
        const legacySaveToPanel = body.saveToPanel === true;

        // Effective flags with sensible defaults
        const generatePlan = explicitGeneratePlan ?? true;
        const generateGrid = explicitGenerateGrid ?? true;
        const savePlan = explicitSavePlan ?? legacySaveToPanel;
        const saveGrid = explicitSaveGrid ?? legacySaveToPanel;
        const asyncGrid = explicitAsyncGrid ?? false; // Default to sync for backward compatibility

        // Get previous panel for continuity
        const previousPanel = await prisma.panel.findFirst({
            where: {
                episodeId,
                order: { lt: panel.order }
            },
            orderBy: { order: 'desc' }
        });

        // Prepare input for Shot Timeline generation
        const duration = panel.targetVideoDuration ?? panel.videoDuration ?? 10;
        // Normalize dryRun to boolean (handle string "true"/"false" or undefined)
        const isDryRun = body.dryRun === true || body.dryRun === "true";
        const input = {
            action: panel.action || "",
            sceneDescription: getSceneLocationSetting(panel.scene) || null,
            emotion: panel.emotion || null,
            mood: null, // Can be extracted from enrichment if available
            cameraMotion: panel.cameraMotion || null,
            cameraType: panel.cameraType || null,
            focalLength: panel.focalLength ?? null,
            startFrameDescription: panel.startFrameDescription ?? null,
            dialogue: panel.dialogue || null,

            duration,
            visualEnrichment: null, // Can be extracted from panel enrichment if available
            previousPanelContext: previousPanel ? {
                action: previousPanel.action || undefined,
                emotion: previousPanel.emotion || undefined,
                cameraMotion: previousPanel.cameraMotion || undefined,
                transitionType: previousPanel.transitionType || undefined,
            } : null,
            dryRun: isDryRun,
        };

        // Generate Shot Timeline plan if requested, or load existing one when only grid is requested
        let plan: ShotTimelinePlan | null = null;
        let formattedTimeline: string | null = null;
        let dryRunResult: unknown | null = null;

        if (generatePlan) {
            try {
                const generatedPlan = await generateShotTimelinePlan(input);
                if (isDryRun) {
                    // For dry runs, wrap the mock plan in dryRunResult instead of plan
                    // The mock plan has schema { prompt, model, config, inputs } and does NOT have phaseCount/phases
                    dryRunResult = generatedPlan;
                    plan = null;
                    formattedTimeline = null;
                } else {
                    plan = generatedPlan as ShotTimelinePlan;
                    formattedTimeline = formatShotTimeline(plan.phases);
                }
            } catch (error: any) {
                console.error("[ShotTimeline] Failed to generate shot timeline plan:", error);
                const errorMessage = error?.message || String(error) || "未知错误";
                return new Response(
                    JSON.stringify({
                        error: "Shot Timeline 生成失败",
                        details: errorMessage,
                    }),
                    {
                        status: 500,
                        headers: { "Content-Type": "application/json" },
                    }
                );
            }
        } else if (generateGrid) {
            // Grid-only mode: require an existing saved ShotTimelinePlan
            if (panel.shotTimelinePlanJson) {
                try {
                    plan = JSON.parse(panel.shotTimelinePlanJson);
                } catch (error) {
                    console.error("[ShotTimeline] Failed to parse existing shotTimelinePlanJson:", error);
                    return badRequestResponse("Shot Timeline 解析失败，请先重新生成 Shot Timeline");
                }
            } else {
                return badRequestResponse("当前分镜没有已保存的 Shot Timeline，请先生成 Shot Timeline");
            }
        }

        // Start frame is optional for grid generation (can use context/references instead)

        let gridImage: { imageData?: string; mimeType?: string; taskId?: string; prompt: string } | null = null;
        let gridImageUrl: string | null = null;

        // Optionally generate grid image (only if we have a plan)
        if (generateGrid && plan) {
            // ASYNC MODE: Create task and return immediately
            if (asyncGrid && !isDryRun) {
                try {
                    const gridTask = await prisma.asyncTask.create({
                        data: {
                            episodeId,
                            panelId,
                            type: "IMAGE_GENERATION",
                            status: "PENDING",
                            metadata: JSON.stringify({
                                subType: 'GRID_IMAGE',
                                panelId,
                                layout: body.layout,
                                prependBlackFrame: body.prependBlackFrame ?? episode.prependBlackFrame ?? true,
                                imageGenModel: body.imageGenModel,
                                logApiCalls: false,
                                batchId: body.batchId,
                                generationIndex: body.generationIndex,
                            }),
                        },
                    });

                    gridImage = {
                        taskId: gridTask.id,
                        prompt: '', // Will be generated by task
                    };

                    console.log(`[ShotTimeline] Created async grid generation task: ${gridTask.id}`);
                } catch (error) {
                    console.error("[ShotTimeline] Failed to create async grid task:", error);
                    // Fall through to sync mode as fallback
                }
            }

            // SYNC MODE: Generate immediately (default, or fallback if async failed)
            if (!asyncGrid || isDryRun) {
                try {
                    // Collect reference images
                    const referenceImageUrls = await collectPanelReferenceImages(
                        panel as Parameters<typeof collectPanelReferenceImages>[0],
                        episode as any
                    );

                    // Convert URLs to reference image format with proper semantic labels and base64 data
                    // Note: Remove panel.imageUrl from referenceImages since it's passed separately as startFrameImageUrl
                    const referenceImages = await buildReferenceImages(
                        referenceImageUrls,
                        panel as PanelWithRelations,
                        episode as any
                    );

                    // Get style context
                    const styleContext = getStyleContext(episode);

                    // Get character description (from main character or first character)
                    const mainCharacter = episode.characters.find(c => c.isMain) || episode.characters[0];
                    const characterDescription = mainCharacter?.appearance || "";

                    // Generate grid
                    const gridResult = await generateTimelineGridDirectly(
                        plan?.phases ?? [],
                        {
                            startFrameImageUrl: panel.imageUrl ?? undefined, // Pass URL, provider will convert to base64
                            startFrameDescription: panel.startFrameDescription ?? undefined,
                            referenceImages,
                            styleContext,
                            characterDescription,
                            aspectRatio: episode.aspectRatio || "16:9",
                            dryRun: isDryRun,
                            // Use episode default (true) when prependBlackFrame is not explicitly provided
                            prependBlackFrame: body.prependBlackFrame ?? episode.prependBlackFrame ?? true,
                        }
                    );

                    if (isDryRun) {
                        dryRunResult = {
                            ...gridResult,
                            // Ensure referenceImages matches DryRunResult format
                            // DryRunResult expects { data: string; mimeType?: string; label?: string }
                            // gridResult.referenceImages should typically be passed through or we use the input referenceImages
                            referenceImages: gridResult.referenceImages || referenceImages,
                            inputs: {
                                startImage: panel.imageUrl || undefined,
                                aspectRatio: episode.aspectRatio || "16:9",
                                characterDescription,
                            }
                        };
                    } else {
                        gridImage = {
                            imageData: gridResult.imageData,
                            mimeType: gridResult.mimeType,
                            taskId: gridResult.taskId,
                            prompt: gridResult.prompt,
                        };
                    }

                    // Save grid image to file if requested
                    if (saveGrid && gridResult.imageData) {
                        const filename = `shot_timeline_grid_${panelId}_${Date.now()}.png`;
                        gridImageUrl = await saveImageToFile(gridResult.imageData, filename);
                    }
                } catch (error) {
                    console.error("[ShotTimeline] Failed to generate grid:", error);
                    // Continue without grid
                }
            }
        }

        // Save plan and/or grid to panel if requested
        let savedPlan = false;
        let savedGrid = false;

        if ((savePlan && formattedTimeline && plan) || (saveGrid && gridImageUrl)) {
            const updateData: Record<string, unknown> = {};

            if (savePlan && formattedTimeline && plan) {
                updateData.shotTimeline = formattedTimeline;
                updateData.shotTimelinePlanJson = JSON.stringify(plan);
                updateData.shotTimelineUpdatedAt = new Date();
                savedPlan = true;
            }

            if (saveGrid && gridImageUrl) {
                updateData.shotTimelineGridImageUrl = gridImageUrl;
                updateData.shotTimelineGridUpdatedAt = new Date();
                savedGrid = true;

                // Save to artifact history (for "抽卡" backtracking)
                try {
                    const { ImageArtifactService } = await import("@/lib/episode/services/imageArtifactService");
                    const batchId = (body.batchId as string | undefined) || undefined;
                    const generationIndex = typeof body.generationIndex === "number" ? body.generationIndex : undefined;

                    await ImageArtifactService.saveImageArtifact({
                        artifactType: "GRID_IMAGE",
                        resourceId: panelId,
                        resourceType: "panel",
                        imageUrl: gridImageUrl,
                        thumbnailUrl: null,
                        prompt: gridImage?.prompt || null,
                        model: undefined, // Could be extracted from episode config if needed
                        metadata: {
                            layout: body.layout || undefined,
                            prependBlackFrame: body.prependBlackFrame || undefined,
                        },
                        episodeId: episodeId,
                        seriesId: episode.seriesId || null,
                        batchId: batchId || null,
                        generationIndex: generationIndex || null,
                        setActive: false, // Let user manually select from history
                    });
                } catch (error) {
                    // Log error but don't fail the request
                    console.error("[ShotTimeline] Failed to save grid artifact history:", error);
                }
            }

            try {
                await prisma.panel.update({
                    where: { id: panelId },
                    data: updateData
                });
            } catch (error) {
                console.error("[ShotTimeline] Failed to save to panel:", error);
                // Continue without saving - user can try again
            }
        }
        return successResponse({
            plan,
            formattedTimeline,
            gridImage,
            gridImageUrl,
            saved: savedPlan || savedGrid,
            savedPlan,
            savedGrid,
            dryRunResult,
        });

    } catch (error) {
        return handleApiError(error, "generate shot timeline");
    }
}

/**
 * PATCH /api/episodes/[id]/panels/[panelId]/shot-timeline
 * Update shot timeline fields for a panel
 */
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: episodeId, panelId } = await getRouteParams(params);
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof Response) return authResult;

        // Verify panel exists
        const panel = await prisma.panel.findFirst({
            where: { id: panelId, episodeId }
        });

        if (!panel) {
            return notFoundResponse("Panel");
        }

        const body = await request.json().catch(() => ({}));
        const { shotTimeline, shotTimelineGridImageUrl, shotTimelinePlanJson } = body;

        // Update panel
        const updated = await prisma.panel.update({
            where: { id: panelId },
            data: {
                ...(shotTimeline !== undefined && {
                    shotTimeline,
                    shotTimelineUpdatedAt: new Date()
                }),
                ...(shotTimelinePlanJson !== undefined && {
                    shotTimelinePlanJson
                }),
                ...(shotTimelineGridImageUrl !== undefined && {
                    shotTimelineGridImageUrl,
                    shotTimelineGridUpdatedAt: new Date()
                }),
            }
        });

        return successResponse({
            panel: {
                id: updated.id,
                shotTimeline: updated.shotTimeline,
                shotTimelineGridImageUrl: updated.shotTimelineGridImageUrl,
            }
        });

    } catch (error) {
        return handleApiError(error, "update shot timeline");
    }
}
