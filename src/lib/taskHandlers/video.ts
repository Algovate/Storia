import prisma from "@/lib/db";
import { getVideoAdapter, VideoAdapter } from "@/lib/videoAdapters";
import "@/lib/videoAdapters/localAdapter";
import "@/lib/videoAdapters/volcengineAdapter";
import { emitTaskUpdate, emitTaskComplete, emitPanelUpdate, emitBatchProgress } from "@/lib/socket";
import { AsyncTaskStatus } from "@prisma/client";
import { downloadProjectVideo } from "@/lib/exportUtils";
import { mixVideoForPanel } from "@/lib/videoMixing";
import { extractFrame, stitchVideos } from "@/lib/video";
import { generateShotSpecFromPanel } from "@/lib/motionPlanner";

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

function getParentTaskId(metadata?: string | null): string | null {
    if (!metadata) return null;
    try {
        const parsed = JSON.parse(metadata) as { parentTaskId?: string };
        return parsed.parentTaskId || null;
    } catch {
        return null;
    }
}

async function updateBatchProgress(projectId: string, parentTaskId: string): Promise<void> {
    const children = await prisma.asyncTask.findMany({
        where: {
            type: "VIDEO_GENERATION",
            metadata: { contains: `"parentTaskId":"${parentTaskId}"` },
            panelId: { not: null },
        },
        select: { status: true },
    });

    const total = children.length;
    const completed = children.filter(t => t.status === AsyncTaskStatus.SUCCEEDED || t.status === AsyncTaskStatus.FAILED).length;
    const failed = children.filter(t => t.status === AsyncTaskStatus.FAILED).length;

    const progress = total === 0 ? 100 : Math.round((completed / total) * 100);
    const status = completed === total
        ? (failed > 0 ? AsyncTaskStatus.FAILED : AsyncTaskStatus.SUCCEEDED)
        : AsyncTaskStatus.RUNNING;

    await prisma.asyncTask.update({
        where: { id: parentTaskId },
        data: {
            status,
            progress: completed === total ? 100 : Math.min(progress, 99),
            error: failed > 0 ? `Failed ${failed}/${total}` : undefined,
        }
    }).catch(console.error);

    emitTaskUpdate({
        projectId,
        taskId: parentTaskId,
        status,
        progress: completed === total ? 100 : Math.min(progress, 99),
        error: failed > 0 ? `Failed ${failed}/${total}` : undefined,
    });

    emitBatchProgress({
        projectId,
        current: completed,
        total,
        type: "video",
    });

    if (completed === total) {
        emitTaskComplete({
            projectId,
            taskId: parentTaskId,
            status,
            progress: 100,
            error: failed > 0 ? `Failed ${failed}/${total}` : undefined,
        });
    }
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
    };

    // Determine End Frame (only for very last segment)
    const isNextLast = chain.currentSegment + 1 === chain.totalSegments;
    const endImageUrl = isNextLast ? chain.finalEndImageUrl : undefined;

    // Calculate correct duration for this segment
    // For last segment: use remaining duration to avoid overshooting
    const nextSegmentNumber = chain.currentSegment + 1;
    let segmentDuration = chain.segmentDuration;

    if (isNextLast && chain.targetDuration) {
        // Remaining duration = total target - (already generated segments * segmentDuration)
        const alreadyGenerated = chain.currentSegment * chain.segmentDuration;
        segmentDuration = Math.max(4, chain.targetDuration - alreadyGenerated); // Min 4s for Volcengine
        console.log(`[Chain] Last segment ${nextSegmentNumber}/${chain.totalSegments}: using remaining duration ${segmentDuration}s (target=${chain.targetDuration}s, generated=${alreadyGenerated}s)`);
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
        console.log(`[TaskPoll] Handling video completion for task ${task.id}, panel ${task.panelId}`);

        // Check if this is a remote URL that needs to be downloaded
        let videoUrlToSave = resultUrl;
        if (resultUrl.startsWith('http://') || resultUrl.startsWith('https://')) {
            // Download remote video to local storage
            // safe implicit assert: if we are here, panelId must be present for remote download context usually, 
            // but let's be safe or just assert if we know caller guarantees it.
            // Actually caller guarantees it.
            const localPath = await downloadProjectVideo(resultUrl, projectId, task.panelId!);
            if (localPath) {
                videoUrlToSave = localPath;
            } else {
                console.warn(`[TaskPoll] Failed to download video, falling back to remote URL`);
            }
        }

        // Perform audio mixing
        const mixedVideoUrl = await mixVideoForPanel(projectId, task.panelId!, videoUrlToSave);
        const aiVideoUrl = videoUrlToSave;

        // Update panel with both URLs
        await prisma.panel.update({
            where: { id: task.panelId! },
            data: {
                videoUrl: mixedVideoUrl,
                aiVideoUrl: aiVideoUrl,
                // Update model if needed
                videoModel: task.model,
            },
        });
        console.log(`[TaskPoll] Panel ${task.panelId} updated with videoUrl: ${mixedVideoUrl}`);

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
                console.log(`[Chain] Processing segment ${chain.currentSegment + 1}/${chain.totalSegments} for task ${task.id}`);

                // 1. Extract Last Frame from current segment to use as start for next
                const frameName = `frame_${task.id}_${chain.currentSegment}.png`;
                const startImageUrl = await extractFrame(currentResultUrl, 'last', frameName, 'temp_frames');

                // 2. Fetch Panel Data to build next spec
                const panel = await prisma.panel.findUnique({ where: { id: task.panelId! } });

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

                        await prisma.asyncTask.update({
                            where: { id: task.id },
                            data: {
                                externalId: nextGen.taskId, // Point to new job
                                status: "RUNNING", // Keep running
                                metadata: JSON.stringify(metadata), // Save updated chain state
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
                console.log(`[Chain] Finalizing chain with ${chain.segmentUrls.length} segments`);

                // Stitch segments
                const stitchName = `stitched_${task.id}.mp4`;
                try {
                    const stitchedUrl = await stitchVideos(chain.segmentUrls, stitchName, 'generated_videos');
                    console.log(`[Chain] Stitched video created: ${stitchedUrl}`);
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
        // Get the adapter for this model
        const adapter = getVideoAdapter(task.model);
        if (!adapter || !adapter.checkStatus) {
            return { taskId: task.id, status: "skipped", error: "No adapter or checkStatus method" };
        }

        // Check task status
        const statusResult = await adapter.checkStatus(task.externalId);

        // Map status
        let newStatus = task.status;
        let resultUrl: string | null = null;
        let error: string | null = null;

        switch (statusResult.status) {
            case "pending":
                newStatus = "PENDING";
                break;
            case "processing":
                newStatus = "RUNNING";
                break;
            case "completed":
                newStatus = "SUCCEEDED";
                resultUrl = statusResult.assetUrl || null;
                break;
            case "failed":
                newStatus = "FAILED";
                error = statusResult.error || "Unknown error";
                break;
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

        // Update task in database
        if (newStatus !== task.status || resultUrl) {
            await prisma.asyncTask.update({
                where: { id: task.id },
                data: {
                    status: newStatus as "PENDING" | "RUNNING" | "SUCCEEDED" | "FAILED",
                    resultUrl,
                    error,
                    progress: statusResult.status === "processing" ? 50 : undefined,
                },
            });

            // If completed, also update the panel's videoUrl
            console.log(`[TaskPoll] Task ${task.id} finished. Status: ${newStatus}, ResultUrl: ${resultUrl}, PanelId: ${task.panelId}, Model: ${task.model}`);

            if (newStatus === "SUCCEEDED" && resultUrl && task.panelId) {
                resultUrl = await handleVideoCompletion(
                    { id: task.id, panelId: task.panelId, model: task.model },
                    projectId,
                    resultUrl
                );
            }

            const parentTaskId = getParentTaskId(task.metadata);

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

                if (parentTaskId) {
                    await updateBatchProgress(projectId, parentTaskId);
                }
            } else {
                emitTaskUpdate({
                    taskId: task.id,
                    projectId,
                    panelId: task.panelId,
                    status: newStatus,
                    progress: statusResult.status === "processing" ? 50 : undefined,
                });
            }

            return { taskId: task.id, status: newStatus, error: error || undefined, updated: true };
        }

        return { taskId: task.id, status: "unchanged" };
    } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Unknown error";
        return { taskId: task.id, status: "error", error: errorMessage };
    }
}
