import prisma from '@/lib/infra/db';
import { prepareVideoGenerationContext } from '@/lib/video/contextBuilder';
import { getVideoAdapter, type TaskStatus } from '@/lib/video/adapters';
import { getVideoModelInfo } from '@/lib/modelCapabilities/loader';
import { downloadEpisodeVideo } from '@/lib/infra/utils/fileUtils';
import { getSoraTemplateFileName } from '@/lib/video/templateMapper';
import { getVideoModelCapabilities } from '@/lib/modelCapabilities';
import { convertToPublicUrl } from '@/lib/video';
import * as path from 'node:path';
import type { StepOutput } from './types';
import { formatElapsedTime, formatElapsedTimeForDisplay, extractErrorMessage, logVideoGenerationApiCall, logUrl, logFilePath } from './utils';

/**
 * Downloads remote video and returns local path, or returns the original URL if already local
 */
async function processVideoUrl(
    videoUrl: string,
    episodeId: string,
    panelId: string,
    taskId: string | undefined,
    modelId: string
): Promise<{ finalUrl: string; absolutePath: string }> {
    // Download remote video to local storage if it's a remote URL
    if (videoUrl.startsWith('http://') || videoUrl.startsWith('https://')) {
        if (!episodeId) {
            throw new Error('Panel missing episodeId, cannot download video');
        }

        const downloadResult = await downloadEpisodeVideo(
            videoUrl,
            episodeId,
            panelId,
            { taskId, model: modelId }
        );
        
        if (downloadResult) {
            const absolutePath = downloadResult.localPath;
            return { finalUrl: downloadResult.publicPath, absolutePath };
        }
    }
    
    // Local path already, convert to absolute path
    const absolutePath = path.isAbsolute(videoUrl)
        ? videoUrl
        : path.join(process.cwd(), 'public', videoUrl);
    // Convert to public URL to ensure we never return absolute paths
    const finalUrl = convertToPublicUrl(videoUrl);
    return { finalUrl, absolutePath };
}

/**
 * Formats failure error message with full status details
 */
function formatFailureError(status: TaskStatus): Error {
    const errorDetails = status.error || 'Unknown error';
    const statusInfo = JSON.stringify(status, null, 2);
    return new Error(`Video failed: ${errorDetails}\nFull status response: ${statusInfo}`);
}

export async function generateVideoAction(
    panel: any,
    dryRun: boolean,
    model?: string,
    logApiCalls: boolean = false,
    duration?: number
): Promise<StepOutput> {
    const { section, verbose, success, error: logError, isVerbose } = await import('@/lib/cli/utils/logger');
    if (isVerbose()) {
        section("=== STEP 3: Generating Video Clip ===");
    }

    const startTime = Date.now();
    const stepOutput: StepOutput = {
        step: 3,
        name: "video_clip",
        startTime: new Date().toISOString(),
    };

    try {
        const videoContext = await prepareVideoGenerationContext(panel.id, model, undefined, duration);

        // Log reference images collected by prepareVideoGenerationContext (verbose only)
        if (isVerbose() && videoContext.referenceImages && videoContext.referenceImages.length > 0) {
            verbose(`Reference images collected: ${videoContext.referenceImages.length} image(s)`);
            
            // Categorize reference images by label
            const characterRefs = videoContext.referenceImages.filter(ref => 
                ref.label && !ref.label.startsWith('Scene:') && !ref.label.startsWith('Item:')
            );
            const sceneRefs = videoContext.referenceImages.filter(ref => 
                ref.label && ref.label.startsWith('Scene:')
            );
            const itemRefs = videoContext.referenceImages.filter(ref => 
                ref.label && ref.label.startsWith('Item:')
            );
            
            const parts: string[] = [];
            if (characterRefs.length > 0) {
                const charNames = characterRefs.map(r => r.label || '').filter(Boolean).join(', ');
                parts.push(`${characterRefs.length} character(s): ${charNames}`);
            }
            if (sceneRefs.length > 0) {
                const sceneNames = sceneRefs.map(r => r.label?.replace('Scene: ', '') || '').filter(Boolean).join(', ');
                parts.push(`${sceneRefs.length} scene(s): ${sceneNames}`);
            }
            if (itemRefs.length > 0) {
                const itemNames = itemRefs.map(r => r.label?.replace('Item: ', '') || '').filter(Boolean).join(', ');
                parts.push(`${itemRefs.length} item(s): ${itemNames}`);
            }
            
            if (parts.length > 0) {
                parts.forEach(part => verbose(`  ${part}`));
            }
        }

        if (!dryRun) {
            const modelId = model || videoContext.model;

            // Output model and configuration info (verbose only)
            const modelInfo = getVideoModelInfo(modelId);
            const displayName = modelInfo.name || modelId;
            const provider = modelInfo.provider || 'unknown';
            verbose(`Using model: ${displayName} (${provider}/${modelInfo.modelId})`);

            // Determine and output reference image type and template info (verbose only)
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

            if (isVerbose()) {
                // Determine reference image type with details
                let referenceImageInfo: string;
                if (panelData?.shotTimelineGridImageUrl) {
                    const gridFileName = panelData.shotTimelineGridImageUrl.split('/').pop() || 'unknown';
                    referenceImageInfo = `Shot Timeline Grid (${gridFileName})`;
                } else if (episodeData?.referenceStrategy === "SMART_GRID") {
                    referenceImageInfo = "SMART_GRID (composite grid from multiple references)";
                } else if (episodeData?.referenceStrategy === "MULTI_REFERENCE") {
                    referenceImageInfo = "MULTI_REFERENCE (independent image references)";
                } else if (episodeData?.referenceStrategy === "OMNI_REF") {
                    referenceImageInfo = "OMNI_REF (structured prompt strategy)";
                } else {
                    const startFrameName = panelData?.imageUrl?.split('/').pop() || 'default';
                    referenceImageInfo = `Start Frame (${startFrameName})`;
                }
                verbose(`Reference image: ${referenceImageInfo}`);

                // Output template file info (for Sora models)
                const modelCaps = getVideoModelCapabilities(modelId);
                const isSoraModel = ['sora2', 'sora2-pro'].includes(modelCaps.modelFamily);
                if (isSoraModel) {
                    const soraStyle = episodeData?.soraGenerationStyle || episodeData?.series?.soraGenerationStyle || null;
                    const templateFileName = getSoraTemplateFileName(soraStyle);
                    if (templateFileName) {
                        verbose(`Template: ${templateFileName}`);
                    }
                }
            }

            const adapter = getVideoAdapter(modelId);

            // Prepare request info for logging
            // Map internal parameter names to actual API field names based on provider
            // Providers that use 'input_reference' instead of 'startImage':
            // - yunwu (for yunwu-sora-2-openai and other Sora models)
            // - openai (sora2Adapter)
            // - gptproto (official adapter)
            const usesInputReference = modelInfo.provider === 'yunwu' 
                || modelInfo.provider === 'openai' 
                || modelInfo.provider === 'gptproto';
            
            // Extract vendor-specific parameters for yunwu provider
            const vendorParams = videoContext.shotSpec.vendorParams as Record<string, unknown> | undefined;
            const yunwuStyle = vendorParams?.style as string | undefined;
            const DEFAULT_STYLE = 'anime'; // Match yunwu adapter default
            
            const requestInfo: Record<string, unknown> = {
                prompt: videoContext.shotSpec.inputs.positivePrompt || '',
                model: modelId,
                duration: videoContext.shotSpec.parameters.duration,
                ...(usesInputReference && videoContext.shotSpec.inputs.startImage
                    ? { input_reference: videoContext.shotSpec.inputs.startImage }
                    : videoContext.shotSpec.inputs.startImage
                    ? { startImage: videoContext.shotSpec.inputs.startImage }
                    : {}),
                ...(videoContext.shotSpec.inputs.endImage ? { endImage: videoContext.shotSpec.inputs.endImage } : {}),
                // Include yunwu-specific parameters if using yunwu provider
                ...(modelInfo.provider === 'yunwu' ? {
                    watermark: false, // yunwu adapter hardcodes this to false
                    private: false,   // yunwu adapter hardcodes this to false
                    style: yunwuStyle || DEFAULT_STYLE
                } : {}),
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
                    
                    // Only log when status changes or every 5 polls to reduce noise
                    const statusChanged = status.status !== lastStatus;
                    const shouldLog = statusChanged || pollCount % 5 === 0;
                    
                    if (shouldLog) {
                        const elapsedStr = formatElapsedTimeForDisplay(pollingStartTime);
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

                    const { finalUrl, absolutePath } = await processVideoUrl(
                        status.assetUrl,
                        panel.episodeId,
                        panel.id,
                        result.taskId,
                        modelId
                    );

                    const elapsed = formatElapsedTime(startTime);
                    success(`Video completed (${elapsed}s)`);
                    logUrl(status.assetUrl, verbose);
                    logFilePath(absolutePath, verbose);

                    await prisma.panel.update({
                        where: { id: panel.id },
                        data: { videoUrl: finalUrl },
                    });
                    stepOutput.output = { success: true, videoUrl: finalUrl };
                } else {
                    throw formatFailureError(status);
                }
            } else if (result.assetUrl) {
                // Synchronous success
                const { finalUrl, absolutePath } = await processVideoUrl(
                    result.assetUrl,
                    panel.episodeId,
                    panel.id,
                    result.taskId,
                    modelId
                );

                const elapsed = formatElapsedTime(startTime);
                success(`Video completed (${elapsed}s)`);
                logUrl(result.assetUrl, verbose);
                logFilePath(absolutePath, verbose);

                await prisma.panel.update({
                    where: { id: panel.id },
                    data: { videoUrl: finalUrl },
                });
                stepOutput.output = { success: true, videoUrl: finalUrl };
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
