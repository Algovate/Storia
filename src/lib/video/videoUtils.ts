/**
 * Shared video processing utilities
 * Used by both videoStitcher and collectionStitcher
 */

import path from "path";
import fs from "fs";
import ffmpeg, { FfmpegCommand } from "fluent-ffmpeg";
import { logger } from "@/lib/infra/logger"; // Import logger

// ============================================================================
// Constants
// ============================================================================

export const SCALE_FILTER = "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1";

export const BASE_VIDEO_OPTIONS = [
    '-c:v', 'libx264',
    '-preset', 'medium',
    '-crf', '23',
    '-movflags', '+faststart',
    '-pix_fmt', 'yuv420p',
];

export const AUDIO_CODEC_OPTIONS = [
    '-c:a', 'aac',
    '-b:a', '192k',
];

// ============================================================================
// Types
// ============================================================================

export interface VideoStitchProgress {
    phase: 'downloading' | 'processing' | 'encoding' | 'mixing' | 'complete';
    percent: number;
    message?: string;
}

export interface TempFileManager {
    tempDir: string;
    files: string[];
    add: (filePath: string) => void;
    cleanup: () => void;
}

// ============================================================================
// Temp File Management
// ============================================================================

/**
 * Create a temp file manager for managing temporary files during video processing
 */
export function createTempFileManager(prefix: string = "video"): TempFileManager {
    const tempDir = path.join(process.cwd(), "public", "temp", `${prefix}_${Date.now()}`);
    fs.mkdirSync(tempDir, { recursive: true });

    const files: string[] = [];

    return {
        tempDir,
        files,
        add(filePath: string) {
            files.push(filePath);
        },
        cleanup() {
            // Cleanup temp files
            for (const file of files) {
                try {
                    if (fs.existsSync(file)) {
                        fs.unlinkSync(file);
                    }
                } catch (e) {
                    logger.warn("[VideoUtils] Failed to cleanup temp file:", { file, error: e });
                }
            }

            // Remove temp directory
            try {
                if (fs.existsSync(tempDir)) {
                    fs.rmSync(tempDir, { recursive: true, force: true });
                }
            } catch (e) {
                logger.warn("[VideoUtils] Failed to cleanup temp directory:", { tempDir, error: e });
            }
        },
    };
}

// ============================================================================
// Video Duration
// ============================================================================

/**
 * Get video duration in seconds using ffprobe
 */
export async function getVideoDuration(videoPath: string): Promise<number> {
    return new Promise((resolve, reject) => {
        ffmpeg.ffprobe(videoPath, (err, metadata) => {
            if (err) {
                reject(err);
                return;
            }
            resolve(metadata.format.duration || 0);
        });
    });
}

/**
 * Check if a video file has an audio stream
 */
export async function hasAudioStream(videoPath: string): Promise<boolean> {
    return new Promise((resolve) => {
        ffmpeg.ffprobe(videoPath, (err, metadata) => {
            if (err) {
                resolve(false);
                return;
            }
            const hasAudio = metadata.streams.some(s => s.codec_type === 'audio');
            resolve(hasAudio);
        });
    });
}

// ============================================================================
// FFmpeg Execution
// ============================================================================

export interface FfmpegExecuteOptions {
    outputPath: string;
    onProgress?: (progress: number) => void;
    progressRange?: { min: number; max: number };
    onCleanup?: () => void;
}

/**
 * Execute FFmpeg command with proper event handling and progress updates
 */
export function executeFfmpegCommand(
    cmd: FfmpegCommand,
    options: FfmpegExecuteOptions
): Promise<void> {
    const {
        outputPath,
        onProgress,
        progressRange = { min: 0, max: 100 },
        onCleanup,
    } = options;

    return new Promise((resolve, reject) => {
        let startTime = Date.now();
        let lastProgressUpdate = progressRange.min;
        let progressInterval: NodeJS.Timeout | null = null;

        const cleanup = () => {
            if (progressInterval) {
                clearInterval(progressInterval);
                progressInterval = null;
            }
            onCleanup?.();
        };

        const mapProgress = (percent: number): number => {
            const range = progressRange.max - progressRange.min;
            return progressRange.min + (percent / 100) * range;
        };

        cmd.output(outputPath)
            .on('start', () => {
                startTime = Date.now();
                if (onProgress) {
                    onProgress(progressRange.min);
                }
                // Set up periodic progress updates based on elapsed time
                progressInterval = setInterval(() => {
                    const elapsed = Date.now() - startTime;
                    const estimatedMax = 180000; // 3 minutes maximum estimate
                    const elapsedRatio = Math.min(1, elapsed / estimatedMax);
                    const timeBasedProgress = mapProgress(elapsedRatio * 95); // Cap at 95%
                    if (timeBasedProgress > lastProgressUpdate) {
                        lastProgressUpdate = timeBasedProgress;
                        onProgress?.(Math.round(timeBasedProgress));
                    }
                }, 5000);
            })
            .on('progress', (progress) => {
                if (progress.percent !== undefined && typeof progress.percent === 'number') {
                    const clampedPercent = Math.min(100, Math.max(0, progress.percent));
                    const mappedProgress = mapProgress(clampedPercent);
                    if (mappedProgress > lastProgressUpdate) {
                        lastProgressUpdate = mappedProgress;
                        onProgress?.(Math.round(mappedProgress));
                    }
                }
            })
            .on('error', (err, _stdout, stderr) => {
                cleanup();
                logger.error('[FFmpeg] Error:', { message: err.message, stderr: stderr });
                reject(err);
            })
            .on('end', () => {
                cleanup();
                onProgress?.(progressRange.max);
                resolve();
            })
            .run();
    });
}

// ============================================================================
// Video Concat
// ============================================================================

export interface ConcatOptions {
    listFilePath: string;
    outputPath: string;
    copyCodec?: boolean;
    onProgress?: (progress: number) => void;
}

/**
 * Simple FFmpeg concat using file list
 */
export async function concatVideos(options: ConcatOptions): Promise<void> {
    const { listFilePath, outputPath, copyCodec = true, onProgress } = options;

    const cmd = ffmpeg()
        .input(listFilePath)
        .inputOptions(['-f', 'concat', '-safe', '0']);

    if (copyCodec) {
        cmd.outputOptions(['-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k']);
    } else {
        cmd.outputOptions([...BASE_VIDEO_OPTIONS, ...AUDIO_CODEC_OPTIONS]);
    }

    await executeFfmpegCommand(cmd, {
        outputPath,
        onProgress,
        progressRange: { min: 0, max: 100 },
    });
}

/**
 * Create a concat list file from video paths
 */
export function createConcatListFile(videoPaths: string[], outputPath: string): void {
    const listContent = videoPaths.map(f => `file '${f}'`).join("\n");
    fs.writeFileSync(outputPath, listContent);
}

// ============================================================================
// BGM Mixing
// ============================================================================

export interface BGMMixOptions {
    videoPath: string;
    bgmPath: string;
    outputPath: string;
    bgmVolume?: number;
    fadeInDuration?: number;
    fadeOutDuration?: number;
    onProgress?: (progress: number) => void;
}

/**
 * Mix BGM audio with video, including fade in/out
 */
export async function mixBGMWithVideo(options: BGMMixOptions): Promise<void> {
    const {
        videoPath,
        bgmPath,
        outputPath,
        bgmVolume = 0.3,
        fadeInDuration = 2,
        fadeOutDuration = 3,
        onProgress,
    } = options;

    // Get video duration for BGM trimming
    const duration = await getVideoDuration(videoPath);

    const cmd = ffmpeg()
        .input(videoPath)
        .input(bgmPath)
        .complexFilter([
            // Original audio
            "[0:a]volume=1[a0]",
            // BGM with fade in/out and loop
            `[1:a]aloop=loop=-1:size=2e+09,atrim=0:${duration},afade=t=in:st=0:d=${fadeInDuration},afade=t=out:st=${duration - fadeOutDuration}:d=${fadeOutDuration},volume=${bgmVolume}[bgm]`,
            // Mix audio
            "[a0][bgm]amix=inputs=2:duration=first:dropout_transition=2[aout]",
        ])
        .outputOptions([
            "-map", "0:v",
            "-map", "[aout]",
            "-c:v", "copy",
            ...AUDIO_CODEC_OPTIONS,
        ]);

    await executeFfmpegCommand(cmd, {
        outputPath,
        onProgress,
        progressRange: { min: 0, max: 100 },
    });
}
