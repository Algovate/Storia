import prisma from "@/lib/infra/db";
import { getVideoAdapter, type VideoAdapter } from "@/lib/video/adapters";
import "@/lib/video/adapters/localAdapter";
import "@/lib/video/adapters/volcengineAdapter";
import "@/lib/video/adapters/sora2Adapter";
import "@/lib/video/adapters/gptproto";
import "@/lib/video/adapters/yunwu";
import { emitTaskUpdate, emitTaskComplete, emitPanelUpdate } from "@/lib/ws";
import { downloadEpisodeVideo } from "@/lib/export/utils";
import { mixVideoForPanel } from "@/lib/video/mixing";
import { getVideoDuration, convertToPublicUrl, resolvePath } from "@/lib/video";
import { extractFrame, stitchVideos } from "@/lib/video";
import path from "path";
import { generateShotSpecFromPanel } from "@/lib/story/motionPlanner";
import { parseBatchMetadata, updateBatchProgress as updateBatchProgressUtil } from "./batchUtils";
import { logger } from "@/lib/infra/logger"; // Import logger
import { getVideoConfig } from "@/lib/config/server";

// Video configuration accessed dynamically in functions


/**
 * Interface for video tasks
 */
interface VideoTaskContext {
    id: string;
    type: string;
    externalId: string | null;
    panelId: string | null;
    status: string;
    metadata: string | null;
    model: string | null;
}

interface VideoTaskChain {
    isChain?: boolean;
    mode?: string;
    currentSegment: number;
    totalSegments: number;
    segmentDuration: number;
    targetDuration?: number;
    finalEndImageUrl?: string;
    segmentUrls: string[];
    segments?: Array<{
        startImageUrl?: string;
        endImageUrl?: string;
        durationSec?: number;
    }>;
}

/**
 * Prepare ShotSpec for the next segment in a video chain
 */
async function prepareNextChainedSegment(
    panel: {
        id: string;
        action: string | null;
        emotion: string | null;
        cameraType: string | null;
        cameraMotion: string | null;
        // Character consistency fields
        charactersOnScreen?: string | null;
        characterConstraints?: string | null;
        // Scene consistency
        sceneId?: string | null;
    },
    chain: {
        currentSegment: number;
        totalSegments: number;
        segmentDuration: number;
        targetDuration?: number;
        finalEndImageUrl?: string;
    },
    startImageUrl: string,
    model: string,
    // Optional scene context
    sceneContext?: {
        description?: string;
    },
    segmentOverride?: {
        duration?: number;
        endImageUrl?: string;
    }
) {
    // Local interface for extended panel properties not yet in types
    interface ExtendedPanel {
        visualEnrichment?: string;
    }

    // ... 

    // Construct input manually with character consistency info
    const panelInput = {
        id: panel.id,
        action: panel.action || "",
        emotion: panel.emotion || "",
        cameraType: panel.cameraType || "",
        cameraMotion: panel.cameraMotion || "",
        imageUrl: startImageUrl, // USE EXTRACTED FRAME
        videoDuration: chain.segmentDuration, // Will be overridden below for last segment
        videoModel: model,
        visualEnrichment: (panel as unknown as ExtendedPanel).visualEnrichment ? JSON.parse((panel as unknown as ExtendedPanel).visualEnrichment!) : null,
        // Character consistency: carry over from original panel
        charactersOnScreen: panel.charactersOnScreen,
        characterConstraints: panel.characterConstraints,
        // Scene consistency
        sceneDescription: sceneContext?.description,
    };

    // Determine End Frame (only for very last segment)
    const isNextLast = chain.currentSegment + 1 === chain.totalSegments;
    const endImageUrl = segmentOverride?.endImageUrl ?? (isNextLast ? chain.finalEndImageUrl : undefined);

    // Calculate correct duration for this segment
    // For last segment: use remaining duration to avoid overshooting
    // const nextSegmentNumber = chain.currentSegment + 1; // Unused
    let segmentDuration = segmentOverride?.duration ?? chain.segmentDuration;

    if (segmentOverride?.duration === undefined && isNextLast && chain.targetDuration) {
        // Remaining duration = total target - (already generated segments * segmentDuration)
        const alreadyGenerated = chain.currentSegment * chain.segmentDuration;
        const remaining = chain.targetDuration - alreadyGenerated;
        // Round to 2 decimal places to avoid floating point precision issues
        segmentDuration = Math.max(4, Math.round(remaining * 100) / 100); // Min 4s for Volcengine
    }
    panelInput.videoDuration = segmentDuration;

    const nextSpec = await generateShotSpecFromPanel(panelInput, {
        model: model,
        endImageUrl: endImageUrl || undefined,
    });

    // Force duration param
    if (nextSpec.parameters) {
        nextSpec.parameters.duration = segmentDuration;
    }

    return nextSpec;
}

/**
 * Handle video task completion: download, mix audio, and update panel
 */
async function handleVideoCompletion(
    task: Pick<VideoTaskContext, 'id' | 'panelId' | 'model' | 'externalId'>,
    episodeId: string,
    resultUrl: string
): Promise<string> {
    try {

        // Check if this is a remote URL that needs to be downloaded
        if (!task.panelId) {
            throw new Error("Panel ID is required for video completion");
        }

        let videoUrlToSave = resultUrl;
        let aiPublicUrl = resultUrl;
        if (resultUrl.startsWith('http://') || resultUrl.startsWith('https://')) {
            // Download remote video to local storage
            // Pass taskId (externalId) and model (required for Yunwu URLs)
            const downloadResult = await downloadEpisodeVideo(
                resultUrl,
                episodeId,
                task.panelId,
                {
                    taskId: task.externalId || undefined,
                    model: task.model || undefined
                }
            );
            if (downloadResult) {
                videoUrlToSave = downloadResult.localPath;
                aiPublicUrl = downloadResult.publicPath;
                logger.info(`[handleVideoCompletion] Successfully downloaded video to ${downloadResult.localPath} (public: ${downloadResult.publicPath})`);
            } else {
                const errorMsg = `Failed to download video from ${resultUrl}. The video cannot be processed without local file.`;
                logger.error(`[handleVideoCompletion] ${errorMsg}`);
                throw new Error(errorMsg);
            }
        } else {
            // If resultUrl is not a remote URL, it might be an absolute path
            // Convert it to public URL to ensure we don't save absolute paths to database
            aiPublicUrl = convertToPublicUrl(resultUrl);
        }

        // Perform audio mixing
        // Note: mixVideoForPanel requires a local file path, not a remote URL
        // If videoUrlToSave is still a remote URL at this point, it's an error
        if (videoUrlToSave.startsWith('http://') || videoUrlToSave.startsWith('https://')) {
            throw new Error(`Cannot mix audio with remote video URL: ${videoUrlToSave}. Video must be downloaded first.`);
        }

        // Get duration of original video before mixing (for comparison)
        let originalDuration: number | null = null;
        if (videoUrlToSave && !videoUrlToSave.startsWith('http')) {
            originalDuration = await getVideoDuration(videoUrlToSave);
            if (originalDuration) {
                logger.info(`[handleVideoCompletion] Original video duration before mixing: ${originalDuration}s`);
            }
        }

        const mixedVideoUrl = await mixVideoForPanel(episodeId, task.panelId, videoUrlToSave);
        const aiVideoUrl = aiPublicUrl;

        // Fetch panel to check target duration
        const panel = await prisma.panel.findUnique({
            where: { id: task.panelId },
            select: { targetVideoDuration: true, videoDuration: true }
        });

        // Extract actual duration from the final mixed video
        let actualDuration: number | null = null;
        if (mixedVideoUrl) {
            // Convert public URL to absolute path if needed before calling getVideoDuration
            // getVideoDuration will also do this internally, but doing it here ensures we have the right path format
            const videoPathForDuration = mixedVideoUrl.startsWith('http') 
                ? mixedVideoUrl  // Remote URL, pass as-is
                : resolvePath(mixedVideoUrl);  // Local path or public URL, resolve to absolute
            
            logger.info(`[handleVideoCompletion] Getting duration from mixed video: ${mixedVideoUrl} -> ${videoPathForDuration}`);
            actualDuration = await getVideoDuration(videoPathForDuration);
            if (actualDuration) {
                logger.info(`[handleVideoCompletion] Extracted duration: ${actualDuration}s from ${mixedVideoUrl}`);

                // Warn if duration was truncated during mixing
                if (originalDuration && actualDuration < originalDuration - 0.5) {
                    logger.warn(`[handleVideoCompletion] WARNING: Video duration was truncated during mixing! Original: ${originalDuration}s, Mixed: ${actualDuration}s (diff: ${(originalDuration - actualDuration).toFixed(2)}s)`);
                }

                // Check against target duration if available
                const targetDuration = panel?.targetVideoDuration;
                if (targetDuration) {
                    const diff = Math.abs(actualDuration - targetDuration);
                    if (diff > 2.0) {
                        logger.warn(`[handleVideoCompletion] WARNING: Final video duration (${actualDuration}s) differs significantly from target (${targetDuration}s)!`);
                    } else {
                        logger.info(`[handleVideoCompletion] Final duration verified against target: ${actualDuration}s (Target: ${targetDuration}s)`);
                    }
                }
            } else {
                // If mixed video fails, try the original AI video
                if (aiVideoUrl && !aiVideoUrl.startsWith('http')) {
                    // Convert public URL to absolute path if needed
                    const aiVideoPathForDuration = resolvePath(aiVideoUrl);
                    logger.info(`[handleVideoCompletion] Trying to get duration from AI video: ${aiVideoUrl} -> ${aiVideoPathForDuration}`);
                    actualDuration = await getVideoDuration(aiVideoPathForDuration);
                    if (actualDuration) {
                        logger.info(`[handleVideoCompletion] Extracted duration: ${actualDuration}s from AI video ${aiVideoUrl}`);
                    }
                }
            }
        }

        // Update panel with both URLs and duration
        const updateData: Record<string, unknown> = {
            videoModel: task.model,
            // Only set aiVideoUrl if it exists and is not remote (should be local by now)
            aiVideoUrl: aiVideoUrl,
        };

        if (actualDuration !== null) {
            updateData.videoDuration = actualDuration;
            updateData.videoUrl = mixedVideoUrl; // Confirmed good
        } else {
            // Mixed video failed validation (0 duration or unreadable)
            logger.warn(`[handleVideoCompletion] Mixed video ${mixedVideoUrl} has invalid duration. Falling back to raw AI video.`);
            // Use the raw AI video as the main videoUrl if mixed fails
            updateData.videoUrl = aiVideoUrl;
            // Try to get duration from raw video again if we haven't
            if (!aiVideoUrl.startsWith('http')) {
                // Convert public URL to absolute path if needed
                const aiVideoPathForDuration = resolvePath(aiVideoUrl);
                logger.info(`[handleVideoCompletion] Getting duration from raw AI video: ${aiVideoUrl} -> ${aiVideoPathForDuration}`);
                const rawDuration = await getVideoDuration(aiVideoPathForDuration);
                if (rawDuration) {
                    updateData.videoDuration = rawDuration;
                }
            }
            if (!updateData.videoDuration) {
                // Warning: we have no valid video to show!
                throw new Error(`Generated video appears invalid (unreadable duration)`);
            }
        }

        // Save to artifact history (for "抽卡" backtracking)
        if (updateData.videoUrl) {
            try {
                const { VideoArtifactService } = await import("@/lib/episode/services/videoArtifactService");
                // Note: batchId and generationIndex would come from task metadata if available
                await VideoArtifactService.saveVideoArtifact({
                    artifactType: "VIDEO",
                    resourceId: task.panelId,
                    resourceType: "panel",
                    videoUrl: updateData.videoUrl as string,
                    aiVideoUrl: null,
                    thumbnailUrl: null,
                    prompt: null, // Could be extracted from task metadata if available
                    model: task.model || null,
                    duration: updateData.videoDuration as number | null,
                    metadata: {
                        isMixed: true,
                    },
                    episodeId: episodeId,
                    panelId: task.panelId,
                    batchId: null, // Could be passed from task metadata if available
                    generationIndex: null,
                    setActive: false, // Let user manually select from history
                });
            } catch (error) {
                // Log error but don't fail the task
                logger.warn("[handleVideoCompletion] Failed to save video artifact history:", error);
            }
        }

        if (updateData.aiVideoUrl && updateData.aiVideoUrl !== updateData.videoUrl) {
            // Save to artifact history (for "抽卡" backtracking)
            try {
                const { VideoArtifactService } = await import("@/lib/episode/services/videoArtifactService");
                // Note: batchId and generationIndex would come from task metadata if available
                await VideoArtifactService.saveVideoArtifact({
                    artifactType: "AI_VIDEO",
                    resourceId: task.panelId,
                    resourceType: "panel",
                    videoUrl: null,
                    aiVideoUrl: updateData.aiVideoUrl as string,
                    thumbnailUrl: null,
                    prompt: null, // Could be extracted from task metadata if available
                    model: task.model || null,
                    duration: updateData.videoDuration as number | null,
                    metadata: {
                        isMixed: false,
                    },
                    episodeId: episodeId,
                    panelId: task.panelId,
                    batchId: null, // Could be passed from task metadata if available
                    generationIndex: null,
                    setActive: false, // Let user manually select from history
                });
            } catch (error) {
                // Log error but don't fail the task
                logger.warn("[handleVideoCompletion] Failed to save AI video artifact history:", error);
            }
        }

        // Update panel with metadata (keep URLs for backward compatibility)
        await prisma.panel.update({
            where: { id: task.panelId },
            data: updateData,
        });

        return (updateData.videoUrl as string) || mixedVideoUrl;

    } catch (err) {
        const errorMessage = err instanceof Error ? err.message : String(err);
        logger.error(`[handleVideoCompletion] Failed to process video for panel ${task.panelId}:`, { errorMessage });

        // Update panel with error information
        if (task.panelId) {
            await prisma.panel.update({
                where: { id: task.panelId },
                data: {
                    videoModel: task.model,
                    // Don't set videoUrl/aiVideoUrl if processing failed
                } as Record<string, unknown>,
            }).catch(updateErr => {
                logger.error(`[handleVideoCompletion] Failed to update panel error state:`, updateErr as Error);
            });
        }

        // Re-throw the error so the task can be marked as failed
        throw err;
    }
}

/**
 * Handle chain processing for multi-segment video generation
 */
/**
 * Helper: Finalize chain by stitching all segments
 */
async function finalizeChain(
    task: VideoTaskContext,
    chain: {
        segmentUrls: string[];
        totalSegments: number;
        targetDuration?: number;
        segmentDuration: number;
        segmentDurations?: number[];
    }
): Promise<{ status: string; resultUrl: string | null; error: string | null; updated: boolean }> {
    // === FINALIZE CHAIN ===
    // Stitch segments
    logger.info(`[ChainProcessing] Task ${task.id}: All segments completed (${chain.segmentUrls.length}/${chain.totalSegments}). Starting stitch...`);
    logger.info(`[ChainProcessing] Task ${task.id}: Segment URLs:`, chain.segmentUrls);

    if (chain.segmentUrls.length !== chain.totalSegments) {
        const errorMsg = `Segment count mismatch: expected ${chain.totalSegments} segments, but only have ${chain.segmentUrls.length}`;
        logger.error(`[ChainProcessing] Task ${task.id}: ${errorMsg}`);
        return { status: "FAILED", resultUrl: null, error: errorMsg, updated: true };
    }

    const stitchName = `stitched_${task.id}.mp4`;
    try {
        const stitchedUrl = await stitchVideos(chain.segmentUrls, stitchName, 'generated_videos');
        logger.info(`[ChainProcessing] Task ${task.id}: Successfully stitched ${chain.segmentUrls.length} segments into: ${stitchedUrl}`);

        // Verify stitched video duration matches expected
        try {
            const stitchedPath = path.join(process.cwd(), 'public', stitchedUrl.replace(/^\//, ''));
            const actualDuration = await getVideoDuration(stitchedPath);
            const expectedDuration = chain.targetDuration
                || (Array.isArray(chain.segmentDurations)
                    ? chain.segmentDurations.reduce((sum, d) => sum + d, 0)
                    : (chain.segmentDuration * chain.totalSegments));

            if (actualDuration && expectedDuration) {
                const durationDiff = Math.abs(actualDuration - expectedDuration);
                if (durationDiff > 2) { // Allow 2s tolerance
                    logger.warn(`[ChainProcessing] Task ${task.id}: Stitched video duration mismatch! Expected ~${expectedDuration}s, got ${actualDuration}s (diff: ${durationDiff.toFixed(2)}s)`);
                } else {
                    logger.info(`[ChainProcessing] Task ${task.id}: Stitched video duration verified: ${actualDuration}s (expected ~${expectedDuration}s)`);
                }
            }
        } catch (verifyErr) {
            logger.warn(`[ChainProcessing] Task ${task.id}: Failed to verify stitched video duration:`, verifyErr as Error);
        }

        return { status: "SUCCEEDED", resultUrl: stitchedUrl, error: null, updated: true };
    } catch (stitchErr) {
        const errorMsg = "Stitching failed: " + (stitchErr instanceof Error ? stitchErr.message : String(stitchErr));
        logger.error(`[ChainProcessing] Task ${task.id}: ${errorMsg}`, stitchErr as Error);
        return { status: "FAILED", resultUrl: null, error: errorMsg, updated: true };
    }
}

/**
 * Helper: Process next segment in chain
 */
async function processNextChainSegment(
    task: VideoTaskContext,
    episodeId: string,
    currentResultUrl: string,
    adapter: VideoAdapter,
    metadata: Record<string, unknown>,
    chain: VideoTaskChain
): Promise<{ status: string; resultUrl: string | null; error: string | null; updated: boolean }> {
    logger.info(`[ChainProcessing] Task ${task.id}: More segments needed (${chain.currentSegment} < ${chain.totalSegments}), preparing next segment...`);

    const isKeyframeChain = chain.mode === "keyframes";
    let startImageUrl: string;
    let endImageUrl: string | undefined;
    let segmentDuration: number | undefined;

    if (isKeyframeChain) {
        const nextSegment = chain.segments?.[chain.currentSegment];
        if (!nextSegment?.startImageUrl) {
            const errorMsg = `Missing keyframe segment for index ${chain.currentSegment}`;
            logger.error(`[ChainProcessing] Task ${task.id}: ${errorMsg}`);
            return { status: "FAILED", resultUrl: null, error: errorMsg, updated: true };
        }
        startImageUrl = nextSegment.startImageUrl;
        endImageUrl = nextSegment.endImageUrl;
        segmentDuration = nextSegment.durationSec;
    } else {
        // 1. Extract Last Frame from current segment to use as start for next
        const frameName = `frame_${task.id}_${chain.currentSegment}.png`;
        logger.info(`[ChainProcessing] Task ${task.id}: Extracting last frame from segment ${chain.currentSegment} for next segment...`);

        try {
            startImageUrl = await extractFrame(currentResultUrl, 'last', frameName, 'temp_frames');
            logger.info(`[ChainProcessing] Task ${task.id}: Extracted frame: ${startImageUrl}`);
        } catch (frameErr) {
            const errorMsg = `Failed to extract frame: ${frameErr instanceof Error ? frameErr.message : String(frameErr)}`;
            logger.error(`[ChainProcessing] Task ${task.id}: ${errorMsg}`);
            return { status: "FAILED", resultUrl: null, error: errorMsg, updated: true };
        }

        // Wait for file system / server to propagation (avoid 404)
        const delayMs = getVideoConfig().processing.chain_file_sync_delay_ms;
        await new Promise(resolve => setTimeout(resolve, delayMs));
    }

    // 2. Fetch Panel Data to build next spec
    if (!task.panelId) {
        const errorMsg = "Panel ID missing for chain segment generation";
        logger.error(`[ChainProcessing] Task ${task.id}: ${errorMsg}`);
        return { status: "FAILED", resultUrl: null, error: errorMsg, updated: true };
    }

    const panel = await prisma.panel.findUnique({
        where: { id: task.panelId },
        include: { scene: true }
    });

    if (!panel) {
        const errorMsg = `Panel ${task.panelId} not found for chain segment generation`;
        logger.error(`[ChainProcessing] Task ${task.id}: ${errorMsg}`);
        return { status: "FAILED", resultUrl: null, error: errorMsg, updated: true };
    }

    // 3. Generate Shot Spec for Next Segment (using helper)
    let nextSpec;
    try {
        nextSpec = await prepareNextChainedSegment(
            panel,
            chain,
            startImageUrl,
            task.model || 'seedance-1-5-pro',
            // Pass Scene Context if available
            panel.scene ? { description: panel.scene.description || undefined } : undefined,
            {
                duration: segmentDuration,
                endImageUrl,
            }
        );
        logger.info(`[ChainProcessing] Task ${task.id}: Generated shot spec for segment ${chain.currentSegment + 1}, duration: ${nextSpec.parameters?.duration}s`);
    } catch (specError) {
        const errorMsg = `Failed to prepare next segment spec: ${specError instanceof Error ? specError.message : String(specError)}`;
        logger.error(`[ChainProcessing] Task ${task.id}: ${errorMsg}`, specError as Error);
        return { status: "FAILED", resultUrl: null, error: errorMsg, updated: true };
    }

    // 4. Submit Next Segment Generation
    logger.info(`[ChainProcessing] Task ${task.id}: Submitting next segment generation (segment ${chain.currentSegment + 1}/${chain.totalSegments})...`);
    let nextGen;
    try {
        nextGen = await adapter.generate(nextSpec);
    } catch (genError) {
        const errorMsg = `Failed to submit next segment generation: ${genError instanceof Error ? genError.message : String(genError)}`;
        logger.error(`[ChainProcessing] Task ${task.id}: ${errorMsg}`, genError as Error);
        return { status: "FAILED", resultUrl: null, error: errorMsg, updated: true };
    }

    if (nextGen.success && nextGen.taskId) {
        logger.info(`[ChainProcessing] Task ${task.id}: Next segment task submitted successfully: ${nextGen.taskId}`);
        // UPDATE TASK TO CONTINUE RUNNING
        chain.currentSegment += 1;

         
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                externalId: nextGen.taskId, // Point to new job
                status: "RUNNING", // Keep running
                metadata: JSON.stringify({
                    ...metadata,
                    chain: chain, // Explicitly save updated chain state
                    createdAt: Date.now(),
                }), // Save updated chain state and reset timeout baseline
                error: null, // Clear any previous errors
            }
        });

        // Notify user of progress via socket
        emitTaskUpdate({
            taskId: task.id,
            episodeId,
            panelId: task.panelId,
            status: "RUNNING",
            progress: Math.floor((chain.currentSegment / chain.totalSegments) * 100),
        });

        return { status: "CHAIN_CONTINUE", resultUrl: null, error: null, updated: true };
    } else {
        const errorMsg = `Chain generation failed for segment ${chain.currentSegment + 1}: ${nextGen.error || "Unknown error"}`;
        logger.error(`[ChainProcessing] Task ${task.id}: ${errorMsg}`);
        return { status: "FAILED", resultUrl: null, error: errorMsg, updated: true };
    }
}

/**
 * Handle chain processing for multi-segment video generation
 */
async function handleChainProcessing(
    task: VideoTaskContext,
    episodeId: string,
    currentResultUrl: string | null,
    adapter: VideoAdapter
): Promise<{ status: string; resultUrl: string | null; error: string | null; updated: boolean }> {
    if (!task.metadata || !task.metadata.includes("isChain")) {
        return { status: "SUCCEEDED", resultUrl: currentResultUrl, error: null, updated: false };
    }

    try {
        const metadata = JSON.parse(task.metadata);
        if (!metadata.chain || !metadata.chain.isChain) {
            return { status: "SUCCEEDED", resultUrl: currentResultUrl, error: null, updated: false };
        }

        const chain = metadata.chain as VideoTaskChain;

        const modeLabel = chain.mode ? `mode=${chain.mode}` : "mode=duration";
        logger.info(`[ChainProcessing] Task ${task.id}: Processing segment ${chain.currentSegment}/${chain.totalSegments}, targetDuration: ${chain.targetDuration}s, segmentDuration: ${chain.segmentDuration}s (${modeLabel})`);

        if (!currentResultUrl) {
            const errorMsg = `No result URL provided for chain segment ${chain.currentSegment}`;
            logger.error(`[ChainProcessing] Task ${task.id}: ${errorMsg}`);
            return { status: "FAILED", resultUrl: null, error: errorMsg, updated: true };
        }

        // Add to segments list
        chain.segmentUrls.push(currentResultUrl);
        logger.info(`[ChainProcessing] Task ${task.id}: Added segment ${chain.currentSegment} URL to chain. Total segments collected: ${chain.segmentUrls.length}`);

        // Check if there are more segments
        if (chain.currentSegment < chain.totalSegments) {
            return await processNextChainSegment(task, episodeId, currentResultUrl, adapter, metadata, chain);
        } else {
            return await finalizeChain(task, chain);
        }

    } catch (e) {
        const errorMessage = e instanceof Error ? e.message : String(e);
        logger.error(`[ChainProcessing] Task ${task.id}: Chain processing error:`, { errorMessage, error: e });
        return { status: "FAILED", resultUrl: null, error: `Chain processing error: ${errorMessage}`, updated: true };
    }
}

/**
 * Handle polling for video generation tasks (Volcengine, Kling, etc.)
 * Includes support for chained video generation.
 */
export async function handleVideoTaskPoll(
    task: VideoTaskContext,
    episodeId: string
): Promise<{ taskId: string; status: string; error?: string; updated?: boolean } | null> {
    if (!task.externalId || !task.model) {
        return { taskId: task.id, status: "skipped", error: "Missing externalId or model" };
    }

    try {
        const config = getVideoConfig().processing;
        // Check for timeout
        const taskTimeoutMs = config.task_timeout_ms;

        // Get task createdAt from database
         
        const taskRecord = await prisma.asyncTask.findUnique({
            where: { id: task.id },
            select: { createdAt: true, metadata: true }
        });

        if (!taskRecord) {
            return { taskId: task.id, status: "error", error: "Task not found in database" };
        }

        let taskCreatedAt = taskRecord.createdAt.getTime();
        if (taskRecord.metadata) {
            try {
                const parsed = JSON.parse(taskRecord.metadata as string) as { createdAt?: number };
                if (typeof parsed.createdAt === "number") {
                    taskCreatedAt = parsed.createdAt;
                }
            } catch {
                // Ignore malformed metadata and fall back to createdAt
            }
        }
        const actualTaskAge = Date.now() - taskCreatedAt;

        if (actualTaskAge > taskTimeoutMs) {
            logger.warn(`[TaskPoll] Task ${task.id} has timed out (age: ${Math.round(actualTaskAge / 1000 / 60)} minutes)`);
             
            await prisma.asyncTask.update({
                where: { id: task.id },
                data: {
                    status: "FAILED",
                    error: `任务超时 (运行时间超过 ${taskTimeoutMs / 1000 / 60} 分钟)`,
                    progress: 100,
                },
            });

            emitTaskComplete({
                taskId: task.id,
                episodeId,
                panelId: task.panelId,
                status: "FAILED",
                error: `任务超时 (运行时间超过 ${taskTimeoutMs / 1000 / 60} 分钟)`,
            });

            return { taskId: task.id, status: "FAILED", error: "Task timeout", updated: true };
        }

        // Get the adapter for this model
        const adapter = getVideoAdapter(task.model);

        if (!adapter || !adapter.checkStatus) {
            return { taskId: task.id, status: "skipped", error: "No adapter or checkStatus method" };
        }

        // Check task status with timeout
        const statusResult = await adapter.checkStatus(task.externalId);

        // Map status
        let newStatus = task.status;
        let resultUrl: string | null = null;
        let error: string | null = null;
        let progress: number | undefined = undefined;

        switch (statusResult.status) {
            case "pending": {
                newStatus = "PENDING";
                // Estimate progress based on task age (pending tasks usually start quickly)
                progress = Math.min(10, Math.floor(actualTaskAge / 1000)); // 1% per second, max 10%
                break;
            }
            case "processing": {
                newStatus = "RUNNING";
                // Estimate progress based on task age (assume config-defined minutes for video generation)
                // Start at 10%, increase to 90% over estimated time
                const estimatedDuration = config.video_generation_estimate_ms;
                const elapsed = Math.min(actualTaskAge, estimatedDuration);
                progress = Math.min(90, 10 + Math.floor((elapsed / estimatedDuration) * 80));
                break;
            }
            case "completed": {
                newStatus = "SUCCEEDED";
                resultUrl = statusResult.assetUrl || null;
                progress = 100;
                break;
            }
            case "failed": {
                newStatus = "FAILED";
                error = statusResult.error || "Unknown error";
                progress = 100;
                logger.error(`[TaskPoll] Task ${task.id} failed:`, { error });
                break;
            }
        }

        // === CHAIN PROCESSING LOGIC ===
        // Intercept succession to handle multi-segment chains
        if (newStatus === "SUCCEEDED" && task.metadata && task.metadata.includes("isChain")) {
            const chainResult = await handleChainProcessing(task, episodeId, resultUrl, adapter);
            if (chainResult.updated) {
                if (chainResult.status === "CHAIN_CONTINUE") {
                    return { taskId: task.id, status: "RUNNING", updated: true };
                }
                newStatus = chainResult.status;
                resultUrl = chainResult.resultUrl;
                error = chainResult.error;
            }
        }

        // Update task in database (always update progress for better feedback)
        const shouldUpdate = newStatus !== task.status || resultUrl || progress !== undefined;
        if (shouldUpdate) {
             
            await prisma.asyncTask.update({
                where: { id: task.id },
                data: {
                    status: newStatus as "PENDING" | "RUNNING" | "SUCCEEDED" | "FAILED",
                    resultUrl,
                    error,
                    progress: progress !== undefined ? progress : (task.status === "RUNNING" ? 50 : undefined),
                    updatedAt: new Date(), // Ensure updatedAt is refreshed
                },
            });

            // If completed, also update the panel's videoUrl
            if (newStatus === "SUCCEEDED" && resultUrl && task.panelId) {
                try {
                    resultUrl = await handleVideoCompletion(
                        { id: task.id, panelId: task.panelId, model: task.model, externalId: task.externalId },
                        episodeId,
                        resultUrl
                    );
                    await prisma.asyncTask.update({
                        where: { id: task.id },
                        data: { resultUrl },
                    });
                } catch (completionError) {
                    // If video completion fails (e.g., download failed), mark task as failed
                    const errorMessage = completionError instanceof Error ? completionError.message : String(completionError);
                    logger.error(`[TaskPoll] Video completion failed for task ${task.id}:`, { errorMessage });

                    newStatus = "FAILED";
                    error = errorMessage;
                    progress = 100;

                    await prisma.asyncTask.update({
                        where: { id: task.id },
                        data: {
                            status: "FAILED",
                            error: errorMessage,
                            progress: 100,
                        },
                    });
                }
            }

            const metadata = parseBatchMetadata(task.metadata);
            const batchId = metadata.batchId || null;
            const total = metadata.total || 0;

            // Emit WebSocket updates for real-time notification
            if (newStatus === "SUCCEEDED" || newStatus === "FAILED") {
                emitTaskComplete({
                    taskId: task.id,
                    episodeId,
                    panelId: task.panelId,
                    status: newStatus,
                    resultUrl: resultUrl,
                    error: error,
                });

                // Also emit panel update if video was generated
                if (newStatus === "SUCCEEDED" && resultUrl && task.panelId) {
                    emitPanelUpdate({
                        panelId: task.panelId,
                        episodeId,
                        status: "APPROVED",
                        videoUrl: resultUrl,
                    });
                }

                if (batchId && total > 0) {
                    await updateBatchProgressUtil(
                        episodeId,
                        batchId,
                        "VIDEO_GENERATION" as const,
                        total,
                        "video"
                    );
                }
            } else {
                // Emit progress update even if status hasn't changed (for better UX)
                emitTaskUpdate({
                    taskId: task.id,
                    episodeId,
                    panelId: task.panelId,
                    status: newStatus,
                    progress: progress !== undefined ? progress : (statusResult.status === "processing" ? 50 : undefined),
                });
            }

            return { taskId: task.id, status: newStatus, error: error || undefined, updated: true };
        }

        // Even if status hasn't changed, update progress if available
        if (progress !== undefined) {
            emitTaskUpdate({
                taskId: task.id,
                episodeId,
                panelId: task.panelId,
                status: newStatus,
                progress,
            });
        }

        return { taskId: task.id, status: "unchanged", updated: progress !== undefined };
    } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Unknown error";
        logger.error(`[TaskPoll] Error polling task ${task.id}:`, err as Error);

        // Update task with error if we can't check status
        try {
             
            await prisma.asyncTask.update({
                where: { id: task.id },
                data: {
                    error: `轮询状态失败: ${errorMessage}`,
                    updatedAt: new Date(),
                },
            });
        } catch (updateErr) {
            logger.error(`[TaskPoll] Failed to update task error:`, updateErr as Error);
        }

        return { taskId: task.id, status: "error", error: errorMessage };
    }
}
