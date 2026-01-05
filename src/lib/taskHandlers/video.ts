import prisma from "@/lib/db";
import { getVideoAdapter, type VideoAdapter } from "@/lib/videoAdapters";
import "@/lib/videoAdapters/localAdapter";
import "@/lib/videoAdapters/volcengineAdapter";
import "@/lib/videoAdapters/sora2Adapter";
import "@/lib/videoAdapters/gptproto";
import { emitTaskUpdate, emitTaskComplete, emitPanelUpdate } from "@/lib/socket";
import { downloadProjectVideo } from "@/lib/exportUtils";
import { mixVideoForPanel } from "@/lib/videoMixing";
import { extractFrame, stitchVideos } from "@/lib/video";
import { generateShotSpecFromPanel } from "@/lib/motionPlanner";
import { parseBatchMetadata, updateBatchProgress as updateBatchProgressUtil } from "./batchUtils";

// Time to wait for file system/server to sync new files before next chain segment
const CHAIN_FILE_SYNC_DELAY_MS = 3000;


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
    },
    chain: {
        currentSegment: number;
        totalSegments: number;
        segmentDuration: number;
        targetDuration?: number;
        finalEndImageUrl?: string;
    },
    startImageUrl: string,
    model: string
) {
    // Local interface for extended panel properties not yet in types
    interface ExtendedPanel {
        visualEnrichment?: string;
    }

    // ... 

    // Construct input manually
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
    };

    // Determine End Frame (only for very last segment)
    const isNextLast = chain.currentSegment + 1 === chain.totalSegments;
    const endImageUrl = isNextLast ? chain.finalEndImageUrl : undefined;

    // Calculate correct duration for this segment
    // For last segment: use remaining duration to avoid overshooting
    // const nextSegmentNumber = chain.currentSegment + 1; // Unused
    let segmentDuration = chain.segmentDuration;

    if (isNextLast && chain.targetDuration) {
        // Remaining duration = total target - (already generated segments * segmentDuration)
        const alreadyGenerated = chain.currentSegment * chain.segmentDuration;
        segmentDuration = Math.max(4, chain.targetDuration - alreadyGenerated); // Min 4s for Volcengine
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
    task: Pick<VideoTaskContext, 'id' | 'panelId' | 'model'>,
    projectId: string,
    resultUrl: string
): Promise<string> {
    try {

        // Check if this is a remote URL that needs to be downloaded
        if (!task.panelId) {
            throw new Error("Panel ID is required for video completion");
        }

        let videoUrlToSave = resultUrl;
        if (resultUrl.startsWith('http://') || resultUrl.startsWith('https://')) {
            // Download remote video to local storage
            const localPath = await downloadProjectVideo(resultUrl, projectId, task.panelId);
            if (localPath) {
                videoUrlToSave = localPath;
            } else {
                console.warn(`[TaskPoll] Failed to download video, falling back to remote URL`);
            }
        }

        // Perform audio mixing
        const mixedVideoUrl = await mixVideoForPanel(projectId, task.panelId, videoUrlToSave);
        const aiVideoUrl = videoUrlToSave;

        // Update panel with both URLs
        await prisma.panel.update({
            where: { id: task.panelId },
            data: {
                videoUrl: mixedVideoUrl,
                aiVideoUrl: aiVideoUrl as string,
                // Update model if needed
                videoModel: task.model,
            } as Record<string, unknown>,
        });

        return mixedVideoUrl;

    } catch (err) {
        console.error(`[TaskPoll] Failed to update panel ${task.panelId} videoUrl:`, err);
        // Even if mixing/saving fails, return the original or downloaded URL so the task can complete
        return resultUrl;
    }
}

/**
 * Handle chain processing for multi-segment video generation
 */
async function handleChainProcessing(
    task: VideoTaskContext,
    projectId: string,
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

        const chain = metadata.chain;

        if (currentResultUrl) {
            // Add to segments list
            chain.segmentUrls.push(currentResultUrl);

            // Check if there are more segments
            if (chain.currentSegment < chain.totalSegments) {
                // 1. Extract Last Frame from current segment to use as start for next
                const frameName = `frame_${task.id}_${chain.currentSegment}.png`;
                const startImageUrl = await extractFrame(currentResultUrl, 'last', frameName, 'temp_frames');

                // Wait for file system / server to propagation (avoid 404)
                await new Promise(resolve => setTimeout(resolve, CHAIN_FILE_SYNC_DELAY_MS));

                // 2. Fetch Panel Data to build next spec
                if (!task.panelId) {
                    return { status: "FAILED", resultUrl: null, error: "Panel ID missing for chain", updated: true };
                }

                const panel = await prisma.panel.findUnique({ where: { id: task.panelId } });

                if (panel) {
                    // 3. Generate Shot Spec for Next Segment (using helper)
                    const nextSpec = await prepareNextChainedSegment(
                        panel,
                        chain,
                        startImageUrl,
                        task.model || 'volcengine-seedance'
                    );

                    // 4. Submit Next Segment Generation
                    const nextGen = await adapter.generate(nextSpec);

                    if (nextGen.success && nextGen.taskId) {
                        // UPDATE TASK TO CONTINUE RUNNING
                        chain.currentSegment += 1;

                        // eslint-disable-next-line @typescript-eslint/no-explicit-any
                        await prisma.asyncTask.update({
                            where: { id: task.id },
                            data: {
                                externalId: nextGen.taskId, // Point to new job
                                status: "RUNNING", // Keep running
                                metadata: JSON.stringify({
                                    ...metadata,
                                    createdAt: Date.now(),
                                }), // Save updated chain state and reset timeout baseline
                                error: null, // Clear any previous errors
                            }
                        });

                        // Notify user of progress via socket
                        emitTaskUpdate({
                            taskId: task.id,
                            projectId,
                            panelId: task.panelId,
                            status: "RUNNING",
                            progress: Math.floor((chain.currentSegment / chain.totalSegments) * 100),
                        });

                        return { status: "CHAIN_CONTINUE", resultUrl: null, error: null, updated: true };
                    } else {
                        return { status: "FAILED", resultUrl: null, error: "Chain generation failed: " + (nextGen.error || "Unknown error"), updated: true };
                    }
                } else {
                    return { status: "FAILED", resultUrl: null, error: "Chain panel not found", updated: true };
                }
            } else {
                // === FINALIZE CHAIN ===
                // Stitch segments
                const stitchName = `stitched_${task.id}.mp4`;
                try {
                    const stitchedUrl = await stitchVideos(chain.segmentUrls, stitchName, 'generated_videos');
                    return { status: "SUCCEEDED", resultUrl: stitchedUrl, error: null, updated: true };
                } catch (stitchErr) {
                    console.error("Stitching failed:", stitchErr);
                    return { status: "FAILED", resultUrl: null, error: "Stitching failed: " + (stitchErr instanceof Error ? stitchErr.message : String(stitchErr)), updated: true };
                }
            }
        }

        return { status: "SUCCEEDED", resultUrl: currentResultUrl, error: null, updated: false };

    } catch (e) {
        console.error("Chain processing error:", e);
        return { status: "FAILED", resultUrl: null, error: "Chain processing error", updated: true };
    }
}

/**
 * Handle polling for video generation tasks (Volcengine, Kling, etc.)
 * Includes support for chained video generation.
 */
export async function handleVideoTaskPoll(
    task: VideoTaskContext,
    projectId: string
): Promise<{ taskId: string; status: string; error?: string; updated?: boolean } | null> {
    if (!task.externalId || !task.model) {
        return { taskId: task.id, status: "skipped", error: "Missing externalId or model" };
    }

    try {
        // Check for timeout (30 minutes = 1800000 ms)
        const TASK_TIMEOUT_MS = 30 * 60 * 1000;

        // Get task createdAt from database
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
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

        if (actualTaskAge > TASK_TIMEOUT_MS) {
            console.warn(`[TaskPoll] Task ${task.id} has timed out (age: ${Math.round(actualTaskAge / 1000 / 60)} minutes)`);
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            await prisma.asyncTask.update({
                where: { id: task.id },
                data: {
                    status: "FAILED",
                    error: `任务超时 (运行时间超过 ${TASK_TIMEOUT_MS / 1000 / 60} 分钟)`,
                    progress: 100,
                },
            });

            emitTaskComplete({
                taskId: task.id,
                projectId,
                panelId: task.panelId,
                status: "FAILED",
                error: `任务超时 (运行时间超过 ${TASK_TIMEOUT_MS / 1000 / 60} 分钟)`,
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
                // Estimate progress based on task age (assume 5-10 minutes for video generation)
                // Start at 10%, increase to 90% over 8 minutes
                const estimatedDuration = 8 * 60 * 1000; // 8 minutes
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
                console.error(`[TaskPoll] Task ${task.id} failed:`, error);
                break;
            }
        }

        // === CHAIN PROCESSING LOGIC ===
        // Intercept succession to handle multi-segment chains
        if (newStatus === "SUCCEEDED" && task.metadata && task.metadata.includes("isChain")) {
            const chainResult = await handleChainProcessing(task, projectId, resultUrl, adapter);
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
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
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
                resultUrl = await handleVideoCompletion(
                    { id: task.id, panelId: task.panelId, model: task.model },
                    projectId,
                    resultUrl
                );
                await prisma.asyncTask.update({
                    where: { id: task.id },
                    data: { resultUrl },
                });
            }

            const metadata = parseBatchMetadata(task.metadata);
            const batchId = metadata.batchId || null;
            const total = metadata.total || 0;

            // Emit WebSocket updates for real-time notification
            if (newStatus === "SUCCEEDED" || newStatus === "FAILED") {
                emitTaskComplete({
                    taskId: task.id,
                    projectId,
                    panelId: task.panelId,
                    status: newStatus,
                    resultUrl: resultUrl,
                    error: error,
                });

                // Also emit panel update if video was generated
                if (newStatus === "SUCCEEDED" && resultUrl && task.panelId) {
                    emitPanelUpdate({
                        panelId: task.panelId,
                        projectId,
                        status: "APPROVED",
                        videoUrl: resultUrl,
                    });
                }

                if (batchId && total > 0) {
                    await updateBatchProgressUtil(
                        projectId,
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
                    projectId,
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
                projectId,
                panelId: task.panelId,
                status: newStatus,
                progress,
            });
        }

        return { taskId: task.id, status: "unchanged", updated: progress !== undefined };
    } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Unknown error";
        console.error(`[TaskPoll] Error polling task ${task.id}:`, err);

        // Update task with error if we can't check status
        try {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            await prisma.asyncTask.update({
                where: { id: task.id },
                data: {
                    error: `轮询状态失败: ${errorMessage}`,
                    updatedAt: new Date(),
                },
            });
        } catch (updateErr) {
            console.error(`[TaskPoll] Failed to update task error:`, updateErr);
        }

        return { taskId: task.id, status: "error", error: errorMessage };
    }
}
