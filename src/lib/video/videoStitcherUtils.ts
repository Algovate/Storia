import path from "path";
import fs from "fs";
import ffmpeg from "fluent-ffmpeg";
import type { PanelData } from "@/types/episode";
import { downloadEpisodeVideo, downloadFile, isYunwuUrl } from "@/lib/infra/utils/fileUtils";
import { logger } from "@/lib/infra/logger"; // Import logger
import prisma from "@/lib/infra/db";

/**
 * Resolve a video URL to an absolute local path
 */
export function resolveVideoPath(url: string): string {
    if (url.startsWith('/')) {
        const absPath = path.join(process.cwd(), 'public', url);
        if (fs.existsSync(absPath)) {
            return absPath;
        }
    }
    if (fs.existsSync(url)) {
        return url;
    }
    return url; // Return as-is if can't resolve (might be remote URL)
}

/**
 * Download a remote video URL to a local temp file
 */
export async function downloadToTempFile(url: string, outputDir: string): Promise<string> {
    const filename = `temp_${Date.now()}_${Math.random().toString(36).substring(7)}.mp4`;
    const localPath = path.join(outputDir, filename);

    await downloadFile(url, localPath);
    return localPath;
}

/**
 * Prepare video inputs for a Episode context (downloads from panel IDs)
 */
async function prepareEpisodeInputs(
    videoUrls: string[],
    episodeId: string,
    panels: PanelData[]
): Promise<{ validInputs: string[]; downloadedVideos: Array<{ panelId: string; localPath: string; publicPath: string }> }> {
    const validInputs: string[] = [];
    const downloadedVideos: Array<{ panelId: string; localPath: string; publicPath: string }> = [];

    for (let i = 0; i < panels.length; i++) {
        const panel = panels[i];
        const url = videoUrls[i];

        if (url.startsWith('http://') || url.startsWith('https://')) {
            try {
                let taskId: string | undefined;
                let model: string | undefined;
                
                // For Yunwu URLs, taskId is required - query database for AsyncTask
                if (isYunwuUrl(url)) {
                    const asyncTask = await prisma.asyncTask.findFirst({
                        where: {
                            panelId: panel.id,
                            type: 'VIDEO_GENERATION',
                            externalId: { not: null }
                        },
                        orderBy: { createdAt: 'desc' },
                        select: {
                            externalId: true,
                            model: true
                        }
                    });
                    
                    if (asyncTask?.externalId) {
                        taskId = asyncTask.externalId;
                        model = asyncTask.model || undefined;
                        logger.info(`[Stitch] Found taskId ${taskId} for Yunwu video panel ${panel.id}`);
                    } else {
                        // If no taskId found, downloadEpisodeVideo will throw an error
                        logger.warn(`[Stitch] Yunwu URL detected but no taskId found for panel ${panel.id}`);
                    }
                }
                
                const downloadResult = await downloadEpisodeVideo(
                    url,
                    episodeId,
                    panel.id,
                    taskId ? { taskId, model } : undefined
                );
                if (downloadResult) {
                    const absPath = downloadResult.localPath;
                    validInputs.push(absPath);
                    downloadedVideos.push({ panelId: panel.id, localPath: downloadResult.localPath, publicPath: downloadResult.publicPath });
                } else {
                    logger.warn(`[Stitch] Failed to download video for panel ${panel.id}, using remote URL`);
                    validInputs.push(url);
                }
            } catch (err) {
                logger.error(`[Stitch] Error downloading video for panel ${panel.id}:`, err as Error);
                validInputs.push(url); // Fallback to remote URL
            }
        } else {
            const resolvedPath = resolveVideoPath(url);
            validInputs.push(resolvedPath);
        }
    }
    return { validInputs, downloadedVideos };
}

/**
 * Prepare video inputs for simple usage (temp file downloads)
 */
async function prepareSimpleInputs(
    videoUrls: string[],
    workDir?: string
): Promise<{ validInputs: string[]; tempFiles: string[] }> {
    const validInputs: string[] = [];
    const tempFiles: string[] = [];

    for (let i = 0; i < videoUrls.length; i++) {
        const url = videoUrls[i];
        try {
            if (url.startsWith('http://') || url.startsWith('https://')) {
                if (workDir) {
                    logger.info(`[Stitch] Downloading segment ${i + 1}/${videoUrls.length} from remote URL...`);
                    const localPath = await downloadToTempFile(url, workDir);
                    tempFiles.push(localPath);
                    validInputs.push(localPath);
                    logger.info(`[Stitch] Successfully downloaded segment ${i + 1} to ${localPath}`);
                } else {
                    logger.warn(`[Stitch] No workDir provided, using remote URL for segment ${i + 1} (may cause issues with concat)`);
                    validInputs.push(url); // Use remote URL if no workDir
                }
            } else {
                const resolvedPath = resolveVideoPath(url);
                if (fs.existsSync(resolvedPath)) {
                    validInputs.push(resolvedPath);
                } else {
                    throw new Error(`Local file not found: ${resolvedPath}`);
                }
            }
        } catch (err) {
            const errorMsg = err instanceof Error ? err.message : String(err);
            logger.error(`[Stitch] Failed to process segment ${i + 1}/${videoUrls.length} (${url}):`, { errorMsg });
            // Don't silently skip - this will cause segment count mismatch
            throw new Error(`Failed to prepare segment ${i + 1}/${videoUrls.length}: ${errorMsg}`);
        }
    }

    if (validInputs.length !== videoUrls.length) {
        throw new Error(`Segment count mismatch: expected ${videoUrls.length} segments, but only prepared ${validInputs.length}`);
    }

    return { validInputs, tempFiles };
}

/**
 * Prepare video inputs: download remote videos and resolve local paths
 */
export async function prepareVideoInputs(
    videoUrls: string[],
    episodeId?: string,
    panels?: PanelData[],
    workDir?: string
): Promise<{
    validInputs: string[];
    tempFiles: string[];
    downloadedVideos: Array<{ panelId: string; localPath: string; publicPath: string }>;
}> {
    let tempFiles: string[] = [];
    let validInputs: string[] = [];
    let downloadedVideos: Array<{ panelId: string; localPath: string; publicPath: string }> = [];

    // If we have panel context, use detailed download logic
    if (episodeId && panels && panels.length === videoUrls.length && workDir) {
        const result = await prepareEpisodeInputs(videoUrls, episodeId, panels);
        validInputs = result.validInputs;
        downloadedVideos = result.downloadedVideos;
    } else {
        // Simple mode: process URLs directly
        const result = await prepareSimpleInputs(videoUrls, workDir);
        validInputs = result.validInputs;
        tempFiles = result.tempFiles;
    }

    // Filter to only valid inputs (existing files or remote URLs)
    const filteredInputs = validInputs.filter(p => p.startsWith('http') || fs.existsSync(p));

    if (filteredInputs.length === 0) {
        // Cleanup temp files before throwing
        cleanupTempFiles(tempFiles);
        throw new Error("没有可拼接的视频文件");
    }

    return {
        validInputs: filteredInputs,
        tempFiles,
        downloadedVideos,
    };
}

/**
 * Check which video files have audio streams
 * Returns an array of booleans - one for each input indicating if it has audio
 */
export async function checkVideoAudioPerInput(
    inputs: string[],
    fallbackDurations: Array<number | null> = []
): Promise<Array<{ hasAudio: boolean; duration: number | null }>> {
    const results: Array<{ hasAudio: boolean; duration: number | null }> = [];

    for (let index = 0; index < inputs.length; index += 1) {
        const inputPath = inputs[index];
        let hasAudio = false;
        let duration: number | null = fallbackDurations[index] ?? null;

        try {
            const probeData = await new Promise<ffmpeg.FfprobeData>((resolve, reject) => {
                ffmpeg.ffprobe(inputPath, (err, data) => {
                    if (err) reject(err);
                    else resolve(data);
                });
            });
            const audioStream = probeData.streams.find(s => s.codec_type === 'audio');
            hasAudio = !!audioStream;
            if (probeData.format?.duration && Number.isFinite(probeData.format.duration)) {
                duration = probeData.format.duration;
            }
        } catch (e) {
            logger.warn(`[Stitch] Failed to probe audio for ${inputPath}:`, e as Error);
        }

        results.push({ hasAudio, duration });
    }
    return results;
}

/**
 * Check if any video files have audio streams (legacy helper)
 */
export async function checkVideoAudio(inputs: string[]): Promise<boolean> {
    const perInputAudio = await checkVideoAudioPerInput(inputs);
    return perInputAudio.some(item => item.hasAudio);
}

/**
 * Cleanup temporary files
 */
export function cleanupTempFiles(files: string[]): void {
    files.forEach(file => {
        try {
            if (fs.existsSync(file)) {
                fs.unlinkSync(file);
            }
        } catch (err) {
            logger.warn(`[Stitch] Failed to cleanup temp file ${file}:`, err as Error);
        }
    });
}

