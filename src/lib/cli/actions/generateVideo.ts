import prisma from '@/lib/infra/db';
import { prepareVideoGenerationContext } from '@/lib/video/contextBuilder';
import { getVideoAdapter, type TaskStatus } from '@/lib/video/adapters';
import { getVideoModelInfo } from '@/lib/modelCapabilities/loader';
import { downloadEpisodeVideo } from '@/lib/infra/utils/fileUtils';
import { getSoraTemplateFileName } from '@/lib/video/templateMapper';
import { getVideoModelCapabilities } from '@/lib/modelCapabilities';
import * as path from 'node:path';
import type { StepOutput } from './types';
import { formatElapsedTime, extractErrorMessage, logVideoGenerationApiCall } from './utils';

export async function generateVideoAction(
    panel: any,
    dryRun: boolean,
    model?: string,
    logApiCalls: boolean = false
): Promise<StepOutput> {
    const { section, verbose, info, success, error: logError } = await import('@/lib/cli/utils/logger');
    section("=== STEP 3: Generating Video Clip ===");

    const startTime = Date.now();
    const stepOutput: StepOutput = {
        step: 3,
        name: "video_clip",
        startTime: new Date().toISOString(),
    };

    try {
        const videoContext = await prepareVideoGenerationContext(panel.id, model);

        if (!dryRun) {
            const modelId = model || videoContext.model;

            // Output model information for visibility
            const modelInfo = getVideoModelInfo(modelId);
            const displayName = modelInfo.name || modelId;
            const provider = modelInfo.provider || 'unknown';
            verbose(`Using model: ${displayName} (${provider}/${modelInfo.modelId})`);

            // Determine and output reference image type and template info
            const [panelData, episodeData] = await Promise.all([
                prisma.panel.findUnique({
                    where: { id: panel.id },
                    select: { shotTimelineGridImageUrl: true, imageUrl: true }
                }),
                prisma.episode.findUnique({
                    where: { id: panel.episodeId },
                    select: { referenceStrategy: true, soraGenerationStyle: true, series: { select: { soraGenerationStyle: true } } }
                })
            ]);

            // Determine reference image type with details
            let referenceImageInfo: string;
            if (panelData?.shotTimelineGridImageUrl) {
                const gridFileName = panelData.shotTimelineGridImageUrl.split('/').pop() || 'unknown';
                referenceImageInfo = `Shot Timeline Grid (${gridFileName})`;
            } else if (episodeData?.referenceStrategy === "SMART_GRID") {
                referenceImageInfo = "SMART_GRID (composite grid from multiple references)";
            } else {
                const startFrameName = panelData?.imageUrl?.split('/').pop() || 'default';
                referenceImageInfo = `Start Frame (${startFrameName})`;
            }
            info(`Reference image: ${referenceImageInfo}`);

            // Output template file info (for Sora models)
            const modelCaps = getVideoModelCapabilities(modelId);
            const isSoraModel = ['sora2', 'sora2-pro'].includes(modelCaps.modelFamily);
            if (isSoraModel) {
                const soraStyle = episodeData?.soraGenerationStyle || episodeData?.series?.soraGenerationStyle || null;
                const templateFileName = getSoraTemplateFileName(soraStyle);
                if (templateFileName) {
                    info(`Template: ${templateFileName}`);
                }
            }

            const adapter = getVideoAdapter(modelId);

            // Prepare request info for logging
            const requestInfo = {
                prompt: videoContext.shotSpec.inputs.positivePrompt || '',
                model: modelId,
                duration: videoContext.shotSpec.parameters.duration,
                startImage: videoContext.shotSpec.inputs.startImage,
                endImage: videoContext.shotSpec.inputs.endImage,
                parameters: videoContext.shotSpec.parameters
            };

            const result = await adapter.generate(videoContext.shotSpec);
            if (!result.success) throw new Error(result.error || "Video generation failed");

            // Log initial API call if enabled
            if (logApiCalls) {
                await logVideoGenerationApiCall(
                    panel.episodeId,
                    panel.id,
                    modelId,
                    modelInfo.provider || undefined,
                    requestInfo,
                    {
                        success: result.success,
                        taskId: result.taskId,
                        assetUrl: result.assetUrl,
                        error: result.error,
                        metadata: result.metadata
                    },
                    verbose
                );
            }

            if (result.taskId && adapter.checkStatus) {
                const pollingStartTime = Date.now();
                let pollCount = 0;
                let lastStatus: string | null = null;
                verbose(`Task ID: ${result.taskId}, polling...`);
                
                // Improved polling loop with better feedback
                let status: TaskStatus = { status: 'processing' };
                while (status.status === 'processing' || status.status === 'pending') {
                    await new Promise((r) => setTimeout(r, 5000));
                    pollCount++;
                    status = await adapter.checkStatus(result.taskId);
                    
                    // Calculate elapsed time
                    const elapsedSeconds = Math.floor((Date.now() - pollingStartTime) / 1000);
                    const elapsedStr = elapsedSeconds < 60 
                        ? `${elapsedSeconds}s` 
                        : `${Math.floor(elapsedSeconds / 60)}m ${elapsedSeconds % 60}s`;
                    
                    // Only log when status changes or every 5 polls to reduce noise
                    const statusChanged = status.status !== lastStatus;
                    const shouldLog = statusChanged || pollCount % 5 === 0;
                    
                    if (shouldLog) {
                        const progressStr = status.progress ? ` (${status.progress}%)` : '';
                        verbose(`[${pollCount}] Status: ${status.status}${progressStr} - ${elapsedStr} elapsed`);
                        lastStatus = status.status;
                    }
                }

                if (status.status === 'completed' && status.assetUrl) {
                    // Log completion if enabled
                    if (logApiCalls) {
                        await logVideoGenerationApiCall(
                            panel.episodeId,
                            panel.id,
                            modelId,
                            modelInfo.provider || undefined,
                            requestInfo,
                            {
                                success: true,
                                taskId: result.taskId,
                                assetUrl: status.assetUrl,
                                progress: status.progress
                            },
                            verbose
                        );
                    }

                    let finalVideoUrl = status.assetUrl;

                    // Download remote video to local storage if it's a remote URL
                    if (status.assetUrl.startsWith('http://') || status.assetUrl.startsWith('https://')) {
                        const episodeId = panel.episodeId;
                        if (!episodeId) {
                            throw new Error('Panel missing episodeId, cannot download video');
                        }

                        // Pass taskId and model for download (required for Yunwu URLs)
                        const localPath = await downloadEpisodeVideo(
                            status.assetUrl,
                            episodeId,
                            panel.id,
                            {
                                taskId: result.taskId || undefined,
                                model: modelId
                            }
                        );
                        if (localPath) {
                            finalVideoUrl = localPath;
                            // Convert relative path to absolute path for display
                            const absolutePath = path.join(process.cwd(), 'public', localPath);
                            success(`Video completed (${formatElapsedTime(startTime)}s): ${status.assetUrl}`);
                            success(`Video saved to: ${absolutePath}`);
                        } else {
                            verbose(`Warning: Failed to download video, keeping remote URL: ${status.assetUrl}`);
                        }
                    } else {
                        // Local path already, show absolute path
                        const absolutePath = path.isAbsolute(finalVideoUrl)
                            ? finalVideoUrl
                            : path.join(process.cwd(), 'public', finalVideoUrl);
                        success(`Video completed (${formatElapsedTime(startTime)}s): ${status.assetUrl}`);
                        success(`Video saved to: ${absolutePath}`);
                    }

                    await prisma.panel.update({
                        where: { id: panel.id },
                        data: { videoUrl: finalVideoUrl },
                    });
                    stepOutput.output = { success: true, videoUrl: finalVideoUrl };
                } else {
                    throw new Error(`Video failed: ${status.error || 'Unknown error'}`);
                }
            } else if (result.assetUrl) {
                // Synchronous success
                let finalVideoUrl = result.assetUrl;

                // Download remote video to local storage if it's a remote URL
                if (result.assetUrl.startsWith('http://') || result.assetUrl.startsWith('https://')) {
                    const episodeId = panel.episodeId;
                    if (!episodeId) {
                        throw new Error('Panel missing episodeId, cannot download video');
                    }

                    // Pass taskId and model for download (required for Yunwu URLs)
                    const localPath = await downloadEpisodeVideo(
                        result.assetUrl,
                        episodeId,
                        panel.id,
                        {
                            taskId: result.taskId || undefined,
                            model: modelId
                        }
                    );
                    if (localPath) {
                        finalVideoUrl = localPath;
                        // Convert relative path to absolute path for display
                        const absolutePath = path.join(process.cwd(), 'public', localPath);
                        success(`Video completed (${formatElapsedTime(startTime)}s): ${result.assetUrl}`);
                        success(`Video saved to: ${absolutePath}`);
                    } else {
                        verbose(`Warning: Failed to download video, keeping remote URL: ${result.assetUrl}`);
                    }
                } else {
                    // Local path already, show absolute path
                    const absolutePath = path.isAbsolute(finalVideoUrl)
                        ? finalVideoUrl
                        : path.join(process.cwd(), 'public', finalVideoUrl);
                    success(`Video completed (${formatElapsedTime(startTime)}s): ${result.assetUrl}`);
                    success(`Video saved to: ${absolutePath}`);
                }

                await prisma.panel.update({
                    where: { id: panel.id },
                    data: { videoUrl: finalVideoUrl },
                });
                stepOutput.output = { success: true, videoUrl: finalVideoUrl };
            }
        } else {
            stepOutput.output = { dryRun: true };
        }

        stepOutput.success = true;
        stepOutput.elapsedTimeMs = Date.now() - startTime;
        return stepOutput;
    } catch (e) {
        stepOutput.success = false;
        // Only include error message, not full error object to avoid leaking base64 data
        const errorMessage = extractErrorMessage(e);
        stepOutput.error = errorMessage;
        logError(`Step 3 failed: ${errorMessage}`);
        throw e;
    }
}
