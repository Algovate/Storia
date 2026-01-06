import path from "path";
import fs from "fs";
import ffmpeg, { FfmpegCommand } from "fluent-ffmpeg";
import { PanelData, EpisodeBGMConfig } from "@/types/episode";
import { generateMixedAudioTrack, EpisodeBGMOptions } from "@/lib/audio/audioMixer";
import prisma from "@/lib/db";
import {
    prepareVideoInputs,
    checkVideoAudioPerInput,
    cleanupTempFiles,
} from "./videoStitcherUtils";

// ============================================================================
// Constants
// ============================================================================

const SCALE_FILTER = "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1";

const BASE_VIDEO_OPTIONS = [
    '-c:v', 'libx264',
    '-preset', 'medium',
    '-crf', '23',
    '-movflags', '+faststart',
    '-pix_fmt', 'yuv420p',
];

const AUDIO_CODEC_OPTIONS = [
    '-c:a', 'aac',
    '-b:a', '192k',
];

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Fetch episode BGM configuration from database
 */
async function fetchEpisodeBGMConfig(episodeId: string): Promise<EpisodeBGMOptions | undefined> {
    const episode = await prisma.episode.findUnique({
        where: { id: episodeId },
        select: { bgmConfig: true },
    });

    if (!episode?.bgmConfig) return undefined;

    try {
        const bgmConfig = JSON.parse(episode.bgmConfig) as EpisodeBGMConfig;

        if (!bgmConfig.enabled || !bgmConfig.trackId) return undefined;

        const bgmTask = await prisma.asyncTask.findFirst({
            where: {
                externalId: bgmConfig.trackId,
                status: 'SUCCEEDED',
            },
            select: { resultUrl: true },
        });

        if (bgmTask?.resultUrl) {
            return {
                config: bgmConfig,
                audioUrl: bgmTask.resultUrl,
            };
        }

        console.warn(`[Stitch] Episode BGM trackId ${bgmConfig.trackId} not found or not ready`);
        return undefined;
    } catch (parseErr) {
        console.warn('[Stitch] Failed to parse bgmConfig:', parseErr);
        return undefined;
    }
}

interface FilterBuildResult {
    filterComplexStr: string;
    hasAudio: boolean;
}

/**
 * Build video scale filters for all inputs
 */
function buildVideoFilters(inputCount: number): { filterParts: string[]; videoNodes: string[] } {
    const filterParts: string[] = [];
    const videoNodes: string[] = [];

    for (let i = 0; i < inputCount; i++) {
        filterParts.push(`[${i}:v]${SCALE_FILTER}[v${i}]`);
        videoNodes.push(`[v${i}]`);
    }

    return { filterParts, videoNodes };
}

/**
 * Build audio filters based on per-input audio availability
 */
function buildAudioFilters(
    audioPerInput: boolean[],
    inputDurations: Array<number | null>,
    filterParts: string[],
    videoNodes: string[]
): FilterBuildResult {
    const anyHasAudio = audioPerInput.some(Boolean);

    if (!anyHasAudio) {
        // No input audio - only concat video
        filterParts.push(`${videoNodes.join('')}concat=n=${audioPerInput.length}:v=1:a=0[v_out]`);
        return {
            filterComplexStr: filterParts.join(';'),
            hasAudio: false,
        };
    }

    // Build audio node filters
    const audioNodes: string[] = [];
    audioPerInput.forEach((hasAudio, index) => {
        if (hasAudio) {
            filterParts.push(`[${index}:a]anull[a${index}]`);
        } else {
            const duration = inputDurations[index];
            const safeDuration = duration && duration > 0 ? duration : 5;
            filterParts.push(`anullsrc=r=44100:cl=stereo:d=${safeDuration}[a${index}]`);
        }
        audioNodes.push(`[a${index}]`);
    });

    // Build interleaved concat: [v0][a0][v1][a1]...[vN][aN]concat=n=N:v=1:a=1
    const interleavedNodes: string[] = [];
    for (let i = 0; i < audioPerInput.length; i++) {
        interleavedNodes.push(videoNodes[i]);
        interleavedNodes.push(audioNodes[i]);
    }
    filterParts.push(`${interleavedNodes.join('')}concat=n=${audioPerInput.length}:v=1:a=1[v_out][a_out]`);

    return {
        filterComplexStr: filterParts.join(';'),
        hasAudio: true,
    };
}

interface AudioOutputConfig {
    filterComplexStr: string;
    outputOptions: string[];
    needsAudioInput: boolean;
}

/**
 * Configure output options based on audio availability
 */
function configureAudioOutput(
    hasInputAudio: boolean,
    mixedAudioPath: string | null,
    filterComplexStr: string,
    validInputCount: number
): AudioOutputConfig {
    const mixedAudioExists = mixedAudioPath && fs.existsSync(mixedAudioPath);

    // Case 1: Mix original video audio with additional audio (BGM/SFX)
    if (hasInputAudio && mixedAudioExists) {
        const mixedAudioIndex = validInputCount;
        const finalFilter = `${filterComplexStr};[a_out][${mixedAudioIndex}:a]amix=inputs=2:duration=first:dropout_transition=0[a_final]`;

        return {
            filterComplexStr: finalFilter,
            outputOptions: [
                '-filter_complex', finalFilter,
                ...BASE_VIDEO_OPTIONS,
                '-map', '[v_out]',
                '-map', '[a_final]',
                ...AUDIO_CODEC_OPTIONS,
                '-shortest'
            ],
            needsAudioInput: true,
        };
    }

    // Case 2: Use original video audio tracks only
    if (hasInputAudio) {
        return {
            filterComplexStr,
            outputOptions: [
                '-filter_complex', filterComplexStr,
                ...BASE_VIDEO_OPTIONS,
                '-map', '[v_out]',
                '-map', '[a_out]',
                ...AUDIO_CODEC_OPTIONS,
            ],
            needsAudioInput: false,
        };
    }

    // Case 3: Use mixed audio only (no original video audio)
    if (mixedAudioExists) {
        return {
            filterComplexStr,
            outputOptions: [
                '-filter_complex', filterComplexStr,
                ...BASE_VIDEO_OPTIONS,
                '-map', '[v_out]',
                `-map`, `${validInputCount}:a`,
                ...AUDIO_CODEC_OPTIONS,
                '-shortest'
            ],
            needsAudioInput: true,
        };
    }

    // Case 4: No audio available
    return {
        filterComplexStr,
        outputOptions: [
            '-filter_complex', filterComplexStr,
            ...BASE_VIDEO_OPTIONS,
            '-map', '[v_out]'
        ],
        needsAudioInput: false,
    };
}

/**
 * Execute FFmpeg command with proper event handling and progress updates
 */
function executeFfmpegCommand(
    cmd: FfmpegCommand,
    outputPath: string,
    tempFiles: string[],
    mixedAudioPath: string | null,
    onProgress?: (progress: number) => void
): Promise<void> {
    return new Promise((resolve, reject) => {
        let startTime = Date.now();
        let lastProgressUpdate = 15;
        let progressInterval: NodeJS.Timeout | null = null;

        const cleanup = () => {
            if (progressInterval) {
                clearInterval(progressInterval);
                progressInterval = null;
            }
        };

        cmd.output(outputPath)
            .on('start', () => {
                startTime = Date.now();
                if (onProgress) {
                    onProgress(15); // Started encoding
                }
                // Set up periodic progress updates based on elapsed time
                // This provides feedback even if ffmpeg doesn't emit progress events
                progressInterval = setInterval(() => {
                    const elapsed = Date.now() - startTime;
                    // Estimate: encoding typically takes 1-3 minutes for video stitching
                    // Use linear scaling to show progress over time
                    const estimatedMax = 180000; // 3 minutes maximum estimate
                    const elapsedRatio = Math.min(1, elapsed / estimatedMax);
                    // Map to range 15-75, with slower progression as time goes on
                    const timeBasedProgress = Math.min(74, 15 + Math.floor(elapsedRatio * 60));
                    if (timeBasedProgress > lastProgressUpdate) {
                        lastProgressUpdate = timeBasedProgress;
                        if (onProgress) {
                            onProgress(timeBasedProgress);
                        }
                    }
                }, 5000); // Update every 5 seconds
            })
            .on('progress', (progress) => {
                // progress.percent may be available for some ffmpeg operations
                if (progress.percent !== undefined && typeof progress.percent === 'number') {
                    // Map ffmpeg progress (0-100) to our range (15-75)
                    // Cap percent at 100 to prevent overflow (ffmpeg can report > 100%)
                    const clampedPercent = Math.min(100, Math.max(0, progress.percent));
                    const mappedProgress = 15 + Math.floor(clampedPercent * 0.6);
                    if (mappedProgress > lastProgressUpdate) {
                        lastProgressUpdate = mappedProgress;
                        if (onProgress) {
                            onProgress(mappedProgress);
                        }
                    }
                }
            })
            .on('error', (err, _stdout, stderr) => {
                cleanup();
                console.error('[Stitch] Error:', err.message);
                console.error('[Stitch] Ffmpeg stderr:', stderr);
                cleanupTempFiles(tempFiles);
                if (mixedAudioPath && fs.existsSync(mixedAudioPath)) {
                    cleanupTempFiles([mixedAudioPath]);
                }
                reject(err);
            })
            .on('end', () => {
                cleanup();
                if (onProgress) {
                    onProgress(75); // Encoding complete
                }
                if (mixedAudioPath && fs.existsSync(mixedAudioPath)) {
                    try { fs.unlinkSync(mixedAudioPath); } catch { /* ignore */ }
                }
                resolve();
            })
            .run();
    });
}

// ============================================================================
// Main Export Functions
// ============================================================================

/**
 * Stitch multiple videos into one with complex audio mixing (Speech + BGM + SFX)
 * @param videoUrls List of panel video URLs
 * @param outputPath Destination file path
 * @param episodeId Optional episode ID for BGM/SFX mixing
 * @param panels Optional panel data for audio timing
 * @param onProgress Optional progress callback (0-100)
 */
export async function stitchVideo(
    videoUrls: string[],
    outputPath: string,
    episodeId?: string,
    panels?: PanelData[],
    onProgress?: (progress: number) => void
): Promise<{ downloadedVideos: Array<{ panelId: string; localPath: string }> }> {
    const downloadedVideos: Array<{ panelId: string; localPath: string }> = [];
    const workDir = path.dirname(outputPath);

    // Ensure the work directory exists
    if (!fs.existsSync(workDir)) {
        fs.mkdirSync(workDir, { recursive: true });
    }

    // 1. Prepare video input files
    const { validInputs, tempFiles, downloadedVideos: prepDownloaded } =
        await prepareVideoInputs(videoUrls, episodeId, panels, workDir);

    downloadedVideos.push(...prepDownloaded);

    // 2. Generate Mixed Audio Track (if episode context exists)
    let mixedAudioPath: string | null = null;
    if (episodeId && panels) {
        try {
            const episodeBGM = await fetchEpisodeBGMConfig(episodeId);
            mixedAudioPath = await generateMixedAudioTrack(panels, episodeId, workDir, episodeBGM);
        } catch (e) {
            console.error("[Stitch] Global mixing failed, falling back to concat:", e);
        }
    }

    // 3. Build FFmpeg command with inputs
    const cmd = ffmpeg();
    for (const url of validInputs) {
        cmd.input(url);
    }

    // 4. Build video filters
    const { filterParts, videoNodes } = buildVideoFilters(validInputs.length);

    // 5. Check audio availability and build audio filters
    const fallbackDurations = panels?.map((panel) => panel.videoDuration ?? null) ?? [];
    const audioInfo = await checkVideoAudioPerInput(validInputs, fallbackDurations);
    const audioPerInput = audioInfo.map((info) => info.hasAudio);
    const inputDurations = audioInfo.map((info) => info.duration);
    const { filterComplexStr, hasAudio } = buildAudioFilters(audioPerInput, inputDurations, filterParts, videoNodes);

    // 6. Configure audio output options
    const audioConfig = configureAudioOutput(hasAudio, mixedAudioPath, filterComplexStr, validInputs.length);

    if (audioConfig.needsAudioInput && mixedAudioPath) {
        cmd.input(mixedAudioPath);
    }

    cmd.outputOptions(audioConfig.outputOptions);

    // 7. Execute FFmpeg command with progress updates
    await executeFfmpegCommand(cmd, outputPath, tempFiles, mixedAudioPath, onProgress);

    return { downloadedVideos };
}

/**
 * Simple FFmpeg concat fallback
 */
export async function simpleStitch(listFilePath: string, outputPath: string, cleanup: () => void): Promise<void> {
    return new Promise((resolve, reject) => {
        ffmpeg()
            .input(listFilePath)
            .inputOptions(['-f concat', '-safe 0'])
            .outputOptions(['-c copy'])
            .output(outputPath)
            .on('end', () => {
                cleanup();
                resolve();
            })
            .on('error', (err) => {
                cleanup();
                reject(err);
            })
            .run();
    });
}
