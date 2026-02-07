import prisma from "@/lib/infra/db";
import { getAIConfig } from "@/lib/config/server";
import { AsyncTaskStatus, AsyncTaskType, Panel } from "@prisma/client";
import { emitTaskUpdate } from "@/lib/ws";
import { generateShotSpecFromPanel } from "@/lib/story/motionPlanner";
import { getVideoAdapter, updateSpecStatus } from "@/lib/video/adapters";
import { mixVideoForPanel } from "@/lib/video/mixing";
import { getVideoDuration, convertToPublicUrl } from "@/lib/video";
import { VideoShotSpec, VideoModel } from "@/types/shotSpec";
import { GenerationResult } from "@/lib/video/adapters";
import { redactShotSpecPrompts } from "@/lib/ai/generationSanitizer";
import { parseBatchMetadata, updateBatchProgress } from "./batchUtils";
import { buildKeyframeSegments, parsePanelKeyframes } from "@/lib/panels/keyframes";
import '@/lib/video/adapters/loadAdapters';
import { claimAsyncTask } from "@/lib/tasks/handlers/taskClaim";
import { DEFAULT_VIDEO_MODEL } from "@/lib/config/constants";
import { getVideoModelCapabilities, snapDuration } from "@/lib/modelCapabilities";
import { generateReferenceGrid } from "@/lib/image/referenceGrid";
import { collectPanelReferenceImages } from "@/lib/video/referenceCollector";
import { getVideoConfig } from "@/lib/config/server";



async function logVideoAudit(
    episodeId: string,
    panelId: string | null,
    action: string,
    input: unknown,
    output: unknown,
    metadata?: Record<string, unknown> | null
) {
    try {
        // Extract durationMs if present, otherwise use old behavior
        const durationMs = metadata?.durationMs as number | undefined;
        if (!durationMs) {
            const { logDirectorAudit } = await import("@/lib/audit/directorAudit");
            logDirectorAudit({
                episodeId,
                panelId: panelId || undefined,
                type: "video_director",
                action,
                input,
                output,
                metadata
            });
            return;
        }

        const startTime = performance.now() - durationMs;
        const { videoAudit } = await import("@/lib/audit/auditHelper");
        const restMetadata = { ...metadata };
        if ('durationMs' in restMetadata) {
            delete restMetadata.durationMs;
        }
        videoAudit.log(action, episodeId, startTime, input, output, restMetadata, panelId || undefined);
    } catch (e) {
        console.warn("Failed to log video audit", e);
    }
}

interface TaskResult {
    taskId: string;
    status: string;
    error?: string;
    updated?: boolean;
}

type TaskMetadata = {
    batchId?: string;
    model?: string;
    skipInference?: boolean;
    total?: number;
};

// Use parseBatchMetadata from batchUtils instead

/**
 * Check if a video generation task can be processed.
 * Always returns true now that cross-panel chain dependencies are removed.
 */
export async function canProcessVideoTask(): Promise<boolean> {
    // Cross-panel continuation chain removed - no dependencies to check
    return true;
}

interface ExtendedPanel extends Panel {
    visualEnrichment?: string;
}

function toPanelInput(
    panel: Panel,
    model: string,
    episodeConfig?: { enableModelAudio?: boolean },
    allPanels?: Panel[],
    styleConfig?: {
        colorContext?: string | null;
        lightingContext?: string | null;
        textureContext?: string | null;
        cameraContext?: string | null;
        globalTone?: string | null;
    },
    aspectRatio?: string | null,
    styleDetail?: string | null,
    globalNegativePrompt?: string | null,
    representationType?: string | null
) {
    const soundSpec = panel.soundDesignSpec ? JSON.parse(panel.soundDesignSpec as string) : {};
    const enableModelAudio = soundSpec.enableModelAudio !== undefined
        ? soundSpec.enableModelAudio
        : (episodeConfig?.enableModelAudio ?? false);

    return {
        id: panel.id,
        action: panel.action || "",
        emotion: panel.emotion || "",
        cameraType: panel.cameraType || "",
        cameraMotion: panel.cameraMotion || "",
        imageUrl: panel.imageUrl || "",
        videoDuration: panel.targetVideoDuration || getVideoConfig().durations.default_target,
        videoModel: model,
        enableModelAudio,
        visualEnrichment: (panel as ExtendedPanel).visualEnrichment ? JSON.parse((panel as ExtendedPanel).visualEnrichment!) : null,
        styleConfig,
        aspectRatio,
        styleDetail,
        globalNegativePrompt,
        shotTimeline: panel.shotTimeline || null,
        representationType,
    };
}


async function updatePanelForGeneration(
    episodeId: string,
    panel: Panel,
    model: string,
    shotSpec: VideoShotSpec,
    genResult: GenerationResult,
    isAsync: boolean
) {
    // Convert assetUrl to public URL to ensure we never save absolute paths to database
    const publicAssetUrl = genResult.assetUrl ? convertToPublicUrl(genResult.assetUrl) : undefined;
    let videoUrl = publicAssetUrl;
    let aiVideoUrl = publicAssetUrl;

    if (!isAsync && genResult.assetUrl) {
        videoUrl = await mixVideoForPanel(episodeId, panel.id, genResult.assetUrl);
        aiVideoUrl = publicAssetUrl; // Use converted URL
    }

    // Extract actual duration from video file (only for local/synced videos)
    let actualDuration: number | null = null;
    if (!isAsync && (videoUrl || aiVideoUrl)) {
        // For sync generation, video is already downloaded and mixed
        const videoToProbe = videoUrl || aiVideoUrl;
        if (videoToProbe) {
            actualDuration = await getVideoDuration(videoToProbe);
            if (actualDuration) {
                console.log(`[updatePanelForGeneration] Extracted duration: ${actualDuration}s from ${videoToProbe}`);
            }
        }
    }
    // For async generation, duration will be extracted in handleVideoCompletion after download

    const redactedSpec = redactShotSpecPrompts(updateSpecStatus(shotSpec, genResult));

    // Save to artifact history (for "抽卡" backtracking)
    if (videoUrl) {
        try {
            const { VideoArtifactService } = await import("@/lib/episode/services/videoArtifactService");
            // Note: batchId and generationIndex would come from metadata if available
            await VideoArtifactService.saveVideoArtifact({
                artifactType: "VIDEO",
                resourceId: panel.id,
                resourceType: "panel",
                videoUrl: videoUrl,
                aiVideoUrl: null,
                thumbnailUrl: null, // Could be generated if needed
                prompt: shotSpec.inputs.positivePrompt || null,
                model: model || null,
                duration: actualDuration || null,
                metadata: {
                    shotSpec: redactedSpec,
                    isMixed: !isAsync,
                },
                episodeId: episodeId,
                panelId: panel.id,
                batchId: null, // Could be passed from metadata if available
                generationIndex: null,
                setActive: false, // Let user manually select from history
            });
        } catch (error) {
            // Log error but don't fail the generation
            console.error("[updatePanelForGeneration] Failed to save video artifact history:", error);
        }
    }

    if (aiVideoUrl && aiVideoUrl !== videoUrl) {
        // Save to artifact history (for "抽卡" backtracking)
        try {
            const { VideoArtifactService } = await import("@/lib/episode/services/videoArtifactService");
            // Note: batchId and generationIndex would come from metadata if available
            await VideoArtifactService.saveVideoArtifact({
                artifactType: "AI_VIDEO",
                resourceId: panel.id,
                resourceType: "panel",
                videoUrl: null,
                aiVideoUrl: aiVideoUrl,
                thumbnailUrl: null,
                prompt: shotSpec.inputs.positivePrompt || null,
                model: model || null,
                duration: actualDuration || null,
                metadata: {
                    shotSpec: redactedSpec,
                },
                episodeId: episodeId,
                panelId: panel.id,
                batchId: null, // Could be passed from metadata if available
                generationIndex: null,
                setActive: false, // Let user manually select from history
            });
        } catch (error) {
            // Log error but don't fail the generation
            console.error("[updatePanelForGeneration] Failed to save AI video artifact history:", error);
        }
    }

    // Update panel with metadata (keep URLs for backward compatibility)
    const updateData: Record<string, unknown> = {
        motionPrompt: null,
        negativePrompt: null,
        shotSpecJson: JSON.stringify(redactedSpec),
    };

    if (videoUrl) {
        updateData.videoUrl = videoUrl; // Keep for backward compatibility
        updateData.videoModel = model;
    }

    if (aiVideoUrl) {
        updateData.aiVideoUrl = aiVideoUrl; // Keep for backward compatibility
    }

    // Update videoDuration if we extracted it
    if (actualDuration !== null) {
        updateData.videoDuration = actualDuration;
    }

    await prisma.panel.update({
        where: { id: panel.id },
        data: updateData,
    });

    return { videoUrl, aiVideoUrl };
}

async function handleCharacterRefVideoTask(task: {
    id: string;
    episodeId: string;
    panelId: string | null;
    metadata: string | null;
    status: string;
}, metadata: Record<string, unknown>): Promise<TaskResult> {
    const { characterId, formId, sourceImageUrl, model } = metadata;
    const selectedModel = (model as string) || (getAIConfig().models.character_ref_video || "yunwu-sora-2");

    if (!characterId || !formId || !sourceImageUrl) {
        throw new Error("Missing required metadata for character reference video task");
    }

    try {
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: AsyncTaskStatus.RUNNING, progress: 0, model: selectedModel }
        });

        // Log start
        await logVideoAudit(task.episodeId, null, "generate_char_video_start", { characterId }, {}, { taskId: task.id, model: selectedModel });

        const adapter = getVideoAdapter(selectedModel);

        // Construct spec for character turnaround
        const shotSpec: VideoShotSpec = {
            id: task.id,
            panelId: "character-ref", // Dummy panelId for this task type
            type: "video",
            status: "pending",
            inputs: {
                positivePrompt: "Single character 3D view, character turnaround, rotating 360 degrees, focus on one character, white background, best quality, high detail, 4k",
                startImage: sourceImageUrl as string,
            },
            parameters: {
                model: selectedModel as VideoModel,
                duration: 4,
                aspectRatio: "16:9",
            }
        };

        const generationStartTime = Date.now();
        const genResult = await adapter.generate(shotSpec);
        const durationMs = Date.now() - generationStartTime;

        if (!genResult.success) {
            throw new Error(genResult.error || "Video generation failed");
        }

        let videoUrl = genResult.assetUrl ? convertToPublicUrl(genResult.assetUrl) : undefined;

        // If async, we update the task with external ID and wait for webhook (or polling)
        // But for simplifiction in this feature, we handle resultUrl if available immediately or assume polling will handle it if asyncGeneration is true.
        // However, this function is called from the worker. If it returns RUNNING, the worker might not poll it unless configured.
        // Existing logic in handleQueuedVideoTask handles async/sync branching. We should mirror it or reuse it.
        // Reusing "updatePanelForGeneration" isn't possible because it takes a Panel.

        const caps = adapter.getCapabilities(selectedModel);

        if (caps.asyncGeneration && genResult.taskId) {
            await prisma.asyncTask.update({
                where: { id: task.id },
                data: {
                    status: AsyncTaskStatus.RUNNING,
                    externalId: genResult.taskId,
                    model: selectedModel,
                    metadata: JSON.stringify({
                        ...metadata,
                        createdAt: generationStartTime,
                    }),
                },
            });
            return { taskId: task.id, status: "RUNNING", updated: true };
        } else if (videoUrl) {
            // Sync success
            await prisma.characterForm.update({
                where: { id: formId as string },
                data: { referenceVideoUrl: videoUrl }
            });

            await prisma.asyncTask.update({
                where: { id: task.id },
                data: {
                    status: AsyncTaskStatus.SUCCEEDED,
                    progress: 100,
                    resultUrl: videoUrl,
                    model: selectedModel,
                },
            });

            await logVideoAudit(task.episodeId, null, "generate_char_video_success", shotSpec, { videoUrl }, { model: selectedModel, durationMs });

            return { taskId: task.id, status: "SUCCEEDED", updated: true };
        } else {
            throw new Error("No video URL returned from sync generation");
        }

    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Unknown error";
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: AsyncTaskStatus.FAILED, error: errorMessage }
        });
        return { taskId: task.id, status: "FAILED", error: errorMessage, updated: true };
    }
}

export async function handleQueuedVideoTask(task: {
    id: string;
    episodeId: string;
    panelId: string | null;
    metadata: string | null;
    status: string;
    updatedAt: Date;
}): Promise<TaskResult | null> {
    const rawMetadata = task.metadata ? JSON.parse(task.metadata) : {};
    const isCharacterRefVideo = rawMetadata.subType === 'CHARACTER_REF_VIDEO';

    if (!task.panelId && !isCharacterRefVideo) {
        return { taskId: task.id, status: "skipped", error: "Missing panelId" };
    }
    if (task.status !== "PENDING" && task.status !== "RUNNING") return null;
    if (!(await claimAsyncTask(task))) return null;

    if (isCharacterRefVideo) {
        return handleCharacterRefVideoTask(task, rawMetadata);
    }

    const batchMeta = parseBatchMetadata(task.metadata);
    const metadata: TaskMetadata = {
        batchId: batchMeta.batchId,
        total: batchMeta.total,
        // Parse additional fields if needed
        ...(() => {
            try {
                const parsed = JSON.parse(task.metadata || '{}') as TaskMetadata;
                return {
                    model: parsed.model,
                    skipInference: parsed.skipInference,
                };
            } catch {
                return {};
            }
        })()
    };
    const batchId = metadata.batchId;
    const selectedModel = metadata.model || DEFAULT_VIDEO_MODEL;
    const batchTotal = metadata.total || 0;

    if (task.status === "PENDING") {
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: AsyncTaskStatus.RUNNING, progress: 0 }
        }).catch(console.error);
    }

    emitTaskUpdate({
        episodeId: task.episodeId,
        taskId: task.id,
        panelId: task.panelId,
        status: AsyncTaskStatus.RUNNING,
        progress: 0,
    });

    try {
        const panel = await prisma.panel.findUnique({
            where: { id: task.panelId! },
            include: {
                scene: {
                    include: {
                        episodeLocation: true,
                        items: true
                    }
                },
                items: true,
            }
        });

        if (!panel) {
            throw new Error("Panel not found");
        }

        if (!panel.imageUrl) {
            throw new Error("Panel missing imageUrl");
        }

        const episode = await prisma.episode.findUnique({
            where: { id: panel.episodeId },
            select: {
                videoGenerationConfig: true,
                sanitizationConfig: true,
                seriesId: true,
                // Episode-level style fields
                representationType: true,
                referenceStrategy: true,
                stylePreset: true,
                styleDetail: true,
                aspectRatio: true,
                globalNegativePrompt: true,
                colorPalette: true,
                lightingStyle: true,
                textureStyle: true,
                cinematicStyle: true,
                toneGuideline: true,
                characters: {
                    include: {
                        defaultForm: true,
                        seriesCharacter: true
                    } as any
                },
                series: {
                    select: {
                        sanitizationConfig: true,
                        stylePreset: true,
                        styleDetail: true,
                        globalNegativePrompt: true,
                        colorPalette: true,
                        lightingStyle: true,
                        textureStyle: true,
                        cinematicStyle: true,
                        toneGuideline: true,
                    }
                }
            }
        });

        const episodeVideoConfig = episode?.videoGenerationConfig
            ? JSON.parse(episode.videoGenerationConfig as string)
            : null;

        // Resolve style context using unified resolver
        const { resolveVideoStyleContext } = await import('@/lib/video/styleContext');
        // Cast to domain Episode type for style resolution compatibility
        const styleContext = resolveVideoStyleContext(episode as unknown as import("@/types/episode").Episode);

        // Map to styleConfig format expected by video generation
        const styleConfig = {
            colorContext: styleContext.colorContext,
            lightingContext: styleContext.lightingContext,
            textureContext: styleContext.textureContext,
            cameraContext: styleContext.cameraContext,
            globalTone: styleContext.globalTone,
        };

        // Use resolved values
        const mergedNegativePrompt = styleContext.globalNegativePrompt;
        const aspectRatio = styleContext.aspectRatio;
        const styleDetail = styleContext.styleDetail;
        const representationType = episode?.representationType || null;

        // Fetch all panels for chain context computation
        const allPanels = await prisma.panel.findMany({
            where: { episodeId: panel.episodeId },
            orderBy: { order: 'asc' },
        });

        // Resolve character consistency reference
        let characterReferenceUrl: string | undefined;
        try {
            if (panel.characterConstraints) {
                const constraints = JSON.parse(panel.characterConstraints);
                const charId = constraints.characterReferenceId;
                // Cast to Episode from types to access characters relation safely
                const episodeWithChars = episode as unknown as import("@/types/episode").Episode;
                if (charId && episodeWithChars?.characters) {
                    const character = episodeWithChars.characters.find(c => c.id === charId);
                    if (character) {
                        const f = character.defaultForm;
                        if (f) {
                            // Prioritize face sheet or three view for AI video gen
                            characterReferenceUrl = f.faceSheetImageUrl ||
                                f.threeViewImageUrl ||
                                f.actionPoseImageUrl ||
                                f.outfitDesignImageUrl ||
                                f.itemDesignImageUrl ||
                                character.seriesCharacter?.imageUrl || undefined;

                            if (characterReferenceUrl) {
                                console.log(`[VideoQueue] Resolved character reference for ${charId}: ${characterReferenceUrl}`);
                            }
                        }
                    }
                }
            }
        } catch (e) {
            console.warn("[VideoQueue] Failed to parse character constraints:", e);
        }

        const adapter = getVideoAdapter(selectedModel);
        const capabilities = adapter.getCapabilities(selectedModel);
        const modelCaps = getVideoModelCapabilities(selectedModel);

        const panelInput = {
            ...toPanelInput(panel, selectedModel, episodeVideoConfig, allPanels, styleConfig, aspectRatio, styleDetail, mergedNegativePrompt, representationType),
            characterReferenceUrl,
        };

        // Reference Image Selection Priority (for models that support reference images):
        // Note: For Sora models (supports_start_frame: false), all images are used as reference images, not start frames
        // 1. Shot Timeline Grid Image (if available) - highest priority as reference
        // 2. SMART_GRID strategy (if referenceStrategy === "SMART_GRID")
        // 3. Panel Image (default) - used as reference image for Sora models, or start frame for models that support it

        // Check for shot timeline grid image (stored in panel)
        // Direct access as it is part of the Panel type now
        const shotTimelineGridImageUrl = panel.shotTimelineGridImageUrl || null;

        if (shotTimelineGridImageUrl) {
            // Priority 1: Use shot timeline grid as reference image
            // For Sora models, this will be passed as a reference image through adapter's startFrame parameter
            // IMPORTANT: We update imageUrl (not characterReferenceUrl) because that's what feeds into shotSpec.inputs.startImage
            panelInput.imageUrl = shotTimelineGridImageUrl as string;
        } else {
            // Handle Reference Grid Strategy (Priority 2)
            // If enabled, we generate a grid of all refs and use it as the visual input
            // Cast episode as any to avoid stale type errors with new field
            // Cast episode to unknown then to shape with referenceStrategy
            const refStrategy = (episode as unknown as { referenceStrategy?: string })?.referenceStrategy;
            if (refStrategy === "SMART_GRID") {
                try {
                    // Collect all images
                    // Cast to exported relation types to verify structural compatibility
                    // We assume the upstream prisma query includes these relations (it does)
                    const imageUrls = collectPanelReferenceImages(
                        panel as unknown as import("@/lib/video/referenceCollector").PanelWithRelations,
                        episode as unknown as import("@/lib/video/referenceCollector").EpisodeWithRelations
                    );

                    if (imageUrls.length > 0) {
                        const gridIncludeBlackFrame = episodeVideoConfig?.gridIncludeBlackFrame ?? false;
                        const gridBuffer = await generateReferenceGrid(imageUrls, {
                            prependBlackTile: gridIncludeBlackFrame
                        });
                        // Convert to Data URI
                        const base64 = gridBuffer.toString('base64');
                        const dataUri = `data:image/jpeg;base64,${base64}`;

                        // Override visual input
                        panelInput.imageUrl = dataUri;
                        // Clear character ref to avoid double-influence (optional, but cleaner)
                        panelInput.characterReferenceUrl = undefined;

                        console.log(`[VideoQueue] Using SMART_GRID strategy with ${imageUrls.length} images (Prepending Black Frame: ${gridIncludeBlackFrame}).`);
                    }
                } catch (e) {
                    console.error("[VideoQueue] Failed to generate reference grid during queue processing:", e);
                    // Fallback to normal single frame (do nothing)
                }
            } else {
                // Priority 3: Use panel image (default)
                // For Sora models (supports_start_frame: false), this is used as reference image
                // For models with supports_start_frame: true, this would be used as start frame
                console.log(`[VideoQueue] Using panel image as ${modelCaps.supportsStartFrame ? 'start frame' : 'reference image'} (default, from panel.imageUrl).`);
            }
        }






        // Cross-panel chain removed - no longer use nextPanel as endImage
        const endImageUrl = undefined;


        // 获取下一个分镜的首帧（如果启用自动链接）
        let nextPanelImageUrl: string | null = null;
        const { resolveAutoLinkEndFrame } = await import("@/lib/panels/serverUtils");
        nextPanelImageUrl = await resolveAutoLinkEndFrame(panel);


        const targetDuration = panelInput.videoDuration || 4;
        const maxDuration = capabilities.maxDuration;
        const durationForSegments = targetDuration > maxDuration
            ? targetDuration
            : snapDuration(selectedModel, targetDuration);

        let chainMetadata = {};
        let currentSegmentShotSpec;

        const keyframes = parsePanelKeyframes(panel.keyframes);
        let keyframeSegments = capabilities.supportsKeyframeConstraint
            ? buildKeyframeSegments(panelInput.imageUrl || null, keyframes, durationForSegments, endImageUrl ?? null, nextPanelImageUrl)
            : [];
        const minSegmentDuration = Math.max(0, modelCaps.minDuration ?? capabilities.minDuration ?? 0);
        if (minSegmentDuration > 0 && keyframeSegments.some(segment => segment.durationSec < minSegmentDuration)) {
            console.warn(
                `[VideoQueue] Keyframe segments too short for model ${selectedModel} (min ${minSegmentDuration}s). Falling back to non-keyframe generation.`
            );
            keyframeSegments = [];
        }
        const hasKeyframeSegments = keyframeSegments.length > 0;
        const firstKeyframeSegment = hasKeyframeSegments ? keyframeSegments[0] : null;
        const initialDuration = firstKeyframeSegment ? firstKeyframeSegment.durationSec : durationForSegments;
        const initialEndImageUrl = firstKeyframeSegment?.endImageUrl || endImageUrl;

        const initialPanelInput = {
            ...panelInput,
            imageUrl: firstKeyframeSegment?.startImageUrl || panelInput.imageUrl,
            videoDuration: initialDuration,
        };

        // Parse sanitization configs
        let episodeSanitizationConfig = null;
        let seriesSanitizationConfig = null;

        if (episode?.sanitizationConfig) {
            try {
                const configStr = typeof episode.sanitizationConfig === "string"
                    ? episode.sanitizationConfig
                    : JSON.stringify(episode.sanitizationConfig);
                episodeSanitizationConfig = JSON.parse(configStr);
            } catch {
                console.warn("[VideoQueue] Failed to parse episode sanitizationConfig");
            }
        }

        const seriesSanitizationRaw = (episode as unknown as import("@/types/episode").Episode).series?.sanitizationConfig;
        if (seriesSanitizationRaw) {
            try {
                const configStr = typeof seriesSanitizationRaw === "string"
                    ? seriesSanitizationRaw
                    : JSON.stringify(seriesSanitizationRaw);
                seriesSanitizationConfig = JSON.parse(configStr);
            } catch {
                console.warn("[VideoQueue] Failed to parse series sanitizationConfig");
            }
        }

        const shotSpec = await generateShotSpecFromPanel(
            initialPanelInput,
            {
                model: selectedModel,
                skipInference: metadata.skipInference,
                endImageUrl: initialEndImageUrl || undefined,
            },
            {
                episode: episodeSanitizationConfig,
                series: seriesSanitizationConfig,
            }
        );

        currentSegmentShotSpec = shotSpec;
        if (currentSegmentShotSpec.parameters) {
            currentSegmentShotSpec.parameters.duration = initialDuration;
        }

        if (keyframeSegments.length > 1) {
            chainMetadata = {
                isChain: true,
                mode: "keyframes",
                totalSegments: keyframeSegments.length,
                currentSegment: 1,
                segmentDuration: keyframeSegments[0].durationSec,
                segmentDurations: keyframeSegments.map(segment => segment.durationSec),
                targetDuration,
                segments: keyframeSegments,
                segmentUrls: []
            };
        } else if (targetDuration > maxDuration && capabilities.supportsKeyframeConstraint) {
            const totalSegments = Math.ceil(targetDuration / maxDuration);

            if (currentSegmentShotSpec.parameters) {
                currentSegmentShotSpec = {
                    ...shotSpec,
                    parameters: {
                        ...shotSpec.parameters,
                        duration: maxDuration,
                    }
                };
                if (currentSegmentShotSpec.inputs.endImage && totalSegments > 1) {
                    const newInputs = { ...currentSegmentShotSpec.inputs };
                    delete newInputs.endImage;
                    currentSegmentShotSpec.inputs = newInputs;
                }
            }

            chainMetadata = {
                isChain: true,
                totalSegments,
                currentSegment: 1,
                segmentDuration: maxDuration,
                targetDuration,
                finalEndImageUrl: endImageUrl,
                segmentUrls: []
            };
        }

        // Record generation start time for timeout tracking
        const generationStartTime = Date.now();


        const genResult = await adapter.generate(currentSegmentShotSpec);
        const durationMs = Date.now() - generationStartTime;

        if (!genResult.success) {
            console.error(`[VideoQueue] Video generation failed for task ${task.id}:`, genResult.error);
            throw new Error(genResult.error || "Video generation failed");
        }

        const { videoUrl, aiVideoUrl } = await updatePanelForGeneration(
            task.episodeId,
            panel,
            selectedModel,
            currentSegmentShotSpec,
            genResult,
            capabilities.asyncGeneration
        );

        if (capabilities.asyncGeneration && genResult.taskId) {
            await logVideoAudit(
                task.episodeId,
                task.panelId,
                "generate_video_async_start",
                currentSegmentShotSpec,
                genResult,
                { model: selectedModel, taskId: genResult.taskId }
            );
            await prisma.asyncTask.update({
                where: { id: task.id },
                data: {
                    status: AsyncTaskStatus.RUNNING,
                    externalId: genResult.taskId,
                    model: selectedModel,
                    metadata: JSON.stringify({
                        batchId,
                        chain: chainMetadata,
                        total: batchTotal,
                        createdAt: generationStartTime, // Track when task was created for timeout
                    }),
                },
            });
        } else {
            await logVideoAudit(
                task.episodeId,
                task.panelId,
                "generate_video_sync",
                currentSegmentShotSpec,
                { videoUrl, aiVideoUrl, ...genResult },
                { model: selectedModel, durationMs }
            );
            // Ensure both videoUrl and aiVideoUrl are public URLs (already converted in updatePanelForGeneration)
            const publicResultUrl = videoUrl ? convertToPublicUrl(videoUrl) : undefined;
            const publicAiVideoUrl = aiVideoUrl ? convertToPublicUrl(aiVideoUrl) : undefined;
            await prisma.asyncTask.update({
                where: { id: task.id },
                data: {
                    status: AsyncTaskStatus.SUCCEEDED,
                    progress: 100,
                    resultUrl: publicResultUrl,
                    model: selectedModel,
                    metadata: JSON.stringify({
                        batchId,
                        duration: genResult.metadata?.duration,
                        aiVideoUrl: publicAiVideoUrl, // Use converted URL instead of genResult.assetUrl
                        total: batchTotal,
                    }),
                },
            });
        }

        // Ensure resultUrl in emitTaskUpdate is also a public URL
        const publicResultUrlForEmit = videoUrl ? convertToPublicUrl(videoUrl) : undefined;
        emitTaskUpdate({
            episodeId: task.episodeId,
            taskId: task.id,
            panelId: task.panelId,
            status: capabilities.asyncGeneration ? AsyncTaskStatus.RUNNING : AsyncTaskStatus.SUCCEEDED,
            progress: capabilities.asyncGeneration ? 0 : 100,
            resultUrl: publicResultUrlForEmit,
        });

        if (!capabilities.asyncGeneration && batchId && batchTotal > 0) {
            await updateBatchProgress(
                task.episodeId,
                batchId,
                AsyncTaskType.VIDEO_GENERATION,
                batchTotal,
                "video"
            );
        }

        return { taskId: task.id, status: capabilities.asyncGeneration ? "RUNNING" : "SUCCEEDED", updated: true };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Unknown error";

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: AsyncTaskStatus.FAILED,
                progress: 100,
                error: errorMessage,
            }
        }).catch(console.error);

        emitTaskUpdate({
            episodeId: task.episodeId,
            taskId: task.id,
            panelId: task.panelId,
            status: AsyncTaskStatus.FAILED,
            progress: 100,
            error: errorMessage,
        });

        if (batchId && batchTotal > 0) {
            await updateBatchProgress(
                task.episodeId,
                batchId,
                AsyncTaskType.VIDEO_GENERATION,
                batchTotal,
                "video"
            );
        }

        return { taskId: task.id, status: "FAILED", error: errorMessage, updated: true };
    }
}
