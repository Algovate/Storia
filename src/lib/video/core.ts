import ffmpeg from 'fluent-ffmpeg';
import ffmpegInstaller from '@ffmpeg-installer/ffmpeg';
import path from 'path';
import fs from 'fs';
import { downloadFile } from '@/lib/infra/utils/fileUtils';
import { logger } from '@/lib/infra/logger';

// Set ffmpeg path
ffmpeg.setFfmpegPath(ffmpegInstaller.path);

export interface AudioLayer {
    url: string;
    startTime?: number; // Start time in seconds (default 0)
    volume?: number;    // Volume multiplier (default 1.0)
}

interface VideoGenerationOptions {
    imageUrl: string; // Absolute path or public URL (needs resolution)
    duration?: number; // Duration in seconds (default 5s)
    outputFilename: string;
    outputDir: string;
}

/**
 * Checks if a path looks like a system/absolute filesystem path
 * (e.g., /Users/..., /home/..., C:\...)
 */
function isSystemPath(inputPath: string): boolean {
    return /^\/(Users|home|var|tmp|opt|usr|System|Library|private)/.test(inputPath) 
        || /^[A-Za-z]:\\/.test(inputPath);
}

/**
 * Resolves a path relative to the public directory and validates it's absolute
 */
function resolveToPublicAbsolute(relativePath: string, description: string): string {
    const resolved = path.join(process.cwd(), 'public', relativePath);
    if (!path.isAbsolute(resolved)) {
        throw new Error(`[resolvePath] Failed to resolve ${description} to absolute path: ${relativePath} -> ${resolved}`);
    }
    logger.info(`[resolvePath] Resolved ${description} to absolute path: ${resolved}`);
    return resolved;
}

/**
 * Resolves a public URL or relative path to an absolute filesystem path.
 * Always returns an absolute path, never a public URL or relative path.
 * 
 * @param inputPath - Public URL (e.g., /video/generated/...), relative path, or absolute system path
 * @returns Absolute filesystem path
 */
export function resolvePath(inputPath: string): string {
    if (!inputPath) {
        throw new Error('resolvePath: inputPath cannot be empty');
    }
    
    // System absolute path: return as-is (e.g., /Users/..., /home/..., C:\...)
    if (path.isAbsolute(inputPath) && isSystemPath(inputPath)) {
        return inputPath;
    }
    
    // Public URL (starts with / but not a system path, e.g., /video/generated/...)
    if (inputPath.startsWith('/')) {
        // Remove leading slash - path.join ignores preceding args if segment is absolute
        return resolveToPublicAbsolute(inputPath.slice(1), `public URL "${inputPath}"`);
    }
    
    // Relative path: assume relative to public directory
    return resolveToPublicAbsolute(inputPath, `relative path "${inputPath}"`);
}

/**
 * Converts an absolute filesystem path to a public URL path.
 * If the path is already a public URL or remote URL, returns it as-is.
 */
export function convertToPublicUrl(videoPath: string): string {
    // If it's already a remote URL, return as-is
    if (videoPath.startsWith('http://') || videoPath.startsWith('https://')) {
        return videoPath;
    }

    // Check if it's an absolute filesystem path
    const publicDir = path.join(process.cwd(), 'public');
    
    if (path.isAbsolute(videoPath)) {
        // If it's within the public directory, convert to public URL
        if (videoPath.startsWith(publicDir)) {
            const publicUrl = `/${path.relative(publicDir, videoPath)}`;
            return publicUrl;
        }
        // If it's an absolute path but not in public directory, try to resolve it
        if (fs.existsSync(videoPath)) {
            const publicUrl = `/${path.relative(publicDir, videoPath)}`;
            // Verify the relative path makes sense (not going outside public)
            if (!publicUrl.startsWith('/..')) {
                return publicUrl;
            }
        }
    }

    // If it starts with / but is not absolute (shouldn't happen on Unix, but handle it)
    // or if it's already a relative public URL, return as-is
    if (videoPath.startsWith('/')) {
        return videoPath;
    }

    // Fallback: return as-is (might be a relative path or something else)
    return videoPath;
}

/**
 * Validates an audio file existence and non-emptiness
 */
function getValidAudioPath(url: string): string | null {
    const absolutePath = resolvePath(url);
    if (!fs.existsSync(absolutePath)) {
        logger.warn(`[getValidAudioPath] Audio file not found: ${absolutePath}`);
        return null;
    }
    const stats = fs.statSync(absolutePath);
    if (stats.size === 0) {
        logger.warn(`[getValidAudioPath] Audio file is empty: ${absolutePath}`);
        return null;
    }
    return absolutePath;
}

/**
 * Generates the pure visual video (Motion Comic) from an image.
 * This is the "Raw AI Video" (Silent).
 */
export async function generateVisualVideo(options: VideoGenerationOptions): Promise<string> {
    const { imageUrl, duration = 10, outputFilename, outputDir } = options;

    const absoluteImagePath = resolvePath(imageUrl);
    const absoluteItemsDir = path.join(process.cwd(), outputDir);
    const absoluteOutputPath = path.join(absoluteItemsDir, outputFilename);

    if (!fs.existsSync(absoluteItemsDir)) {
        fs.mkdirSync(absoluteItemsDir, { recursive: true });
    }

    if (!fs.existsSync(absoluteImagePath)) {
        throw new Error(`Image file not found: ${absoluteImagePath}`);
    }

    return new Promise((resolve, reject) => {
        ffmpeg(absoluteImagePath)
            .loop(duration)
            .fps(30)
            // Simple zoom effect: Start at 1.0, zoom to 1.1 over duration
            .videoFilters(`scale=1280:720,zoompan=z='min(zoom+0.0015,1.5)':d=700:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`)
            .outputOptions([
                '-c:v libx264',
                '-tune stillimage',
                '-pix_fmt yuv420p',
                `-t ${duration}` // Force duration since no audio
            ])
            .on('start', (cmdLine) => {
                logger.info(`[generateVisualVideo] Spawned Ffmpeg (Visual) with command: ${cmdLine}`);
            })
            .on('error', (err) => {
                logger.error(`[generateVisualVideo] Visual Generation Error: ${err.message}`);
                reject(err);
            })
            .on('end', () => {
                logger.info('[generateVisualVideo] Visual Processing finished!');
                const publicUrl = `/${path.relative(path.join(process.cwd(), 'public'), absoluteOutputPath)}`;
                resolve(publicUrl);
            })
            .save(absoluteOutputPath);
    });
}

/**
 * Mixes audio layers into an existing video file.
 */
export async function mixAudioWithVideo(
    videoUrl: string,
    audioLayers: AudioLayer[],
    outputFilename: string,
    outputDir: string
): Promise<string> {
    const absoluteVideoPath = resolvePath(videoUrl);
    const absoluteItemsDir = path.join(process.cwd(), outputDir);
    const absoluteOutputPath = path.join(absoluteItemsDir, outputFilename);

    // Ensure output directory exists
    if (!fs.existsSync(absoluteItemsDir)) {
        fs.mkdirSync(absoluteItemsDir, { recursive: true });
    }

    if (!fs.existsSync(absoluteVideoPath)) {
        throw new Error(`Video file not found: ${absoluteVideoPath}`);
    }

    // If no audio layers, just copy the video (or return original url if we want to skip copy, but new file is safer)
    if (!audioLayers || audioLayers.length === 0) {
        return videoUrl;
    }

    // Collect valid layers
    const validLayers = audioLayers.map(layer => ({
        ...layer,
        absolutePath: getValidAudioPath(layer.url)
    })).filter(layer => layer.absolutePath !== null) as (AudioLayer & { absolutePath: string })[];

    if (validLayers.length === 0) {
        logger.warn("[mixAudioWithVideo] No valid audio layers found, returning original video.");
        return videoUrl;
    }

    // Check if input video has audio stream
    const hasSourceAudio = await new Promise<boolean>((resolve) => {
        ffmpeg.ffprobe(absoluteVideoPath, (err, metadata) => {
            if (err) resolve(false);
            else {
                const audioStream = metadata.streams.find(s => s.codec_type === 'audio');
                resolve(!!audioStream);
            }
        });
    });

    return new Promise((resolve, reject) => {
        let command = ffmpeg(absoluteVideoPath);

        // Add audio inputs
        validLayers.forEach(layer => {
            command = command.input(layer.absolutePath);
        });

        // Construct complex filter
        const filterComplex: string[] = [];
        const mixInputs: string[] = [];

        // Add source audio to mix if present
        if (hasSourceAudio) {
            // Source video is Input 0
            mixInputs.push('[0:a]');
        }

        validLayers.forEach((layer, index) => {
            // Input index starts at 1 (0 is video)
            const inputIndex = index + 1;
            const delayMs = Math.round((layer.startTime || 0) * 1000);
            const volume = layer.volume !== undefined ? layer.volume : 1.0;

            let currentStream = `[${inputIndex}:a]`;

            // Add delay
            if (delayMs > 0) {
                filterComplex.push(`${currentStream}adelay=${delayMs}|${delayMs}[a_delayed_${index}]`);
                currentStream = `[a_delayed_${index}]`;
            }

            // Apply volume
            filterComplex.push(`${currentStream}volume=${volume}[a_vol_${index}]`);
            mixInputs.push(`[a_vol_${index}]`);
        });

        // Mix all audio streams
        // Note: If only source audio and no layers, we technically don't need amix, but it's fine.
        if (mixInputs.length > 1) {
            // duration=longest ensures we include all audio (e.g. BGM).
            // We'll rely on -shortest to trim the END of the video.
            filterComplex.push(`${mixInputs.join('')}amix=inputs=${mixInputs.length}:duration=longest[a_mixed]`);
        } else if (mixInputs.length === 1) {
            // Just pass the single audio stream through (e.g. source only, or single layer only)
            filterComplex.push(`${mixInputs[0]}anull[a_mixed]`);
        } else {
            // Should not happen as we check layers length check above, BUT if layers are empty and no source audio...
            // The function top check handles layers=0.
            // But if layers>0 but invalid?
            // Safest is to create silent audio if nothing else.
            filterComplex.push(`anullsrc=channel_layout=stereo:sample_rate=44100[a_mixed]`);
        }

        // Add pad filter to extend audio indefinitely with silence
        // This ensures that if audio is shorter than video, -shortest will wait for VIDEO to end.
        filterComplex.push('[a_mixed]apad[a_out]');

        command = command.complexFilter(filterComplex);

        command = command.outputOptions([
            '-map 0:v',      // Keep video stream from input 0
            '-map [a_out]',  // Use padded mixed audio stream
            '-c:v copy',     // Copy video stream (no re-encoding!) - very fast
            '-c:a aac',      // Encode audio
            '-b:a 192k',
            '-shortest'      // Cut when the SHORTEST stream ends. Since audio is padded (infinite), Video is the shortest.
        ]);

        command
            .on('start', (cmdLine) => {
                logger.info(`[mixAudioWithVideo] Spawned Ffmpeg (Mixing) with command: ${cmdLine}`);
            })
            .on('error', (err) => {
                logger.error(`[mixAudioWithVideo] Mixing Error: ${err.message}`);
                // Cleanup potentially corrupted output file
                if (fs.existsSync(absoluteOutputPath)) {
                    try { 
                        fs.unlinkSync(absoluteOutputPath); 
                    } catch (e) { 
                        logger.error(`[mixAudioWithVideo] Failed to cleanup output file: ${e}`); 
                    }
                }
                reject(err);
            })
            .on('end', () => {
                logger.info('[mixAudioWithVideo] Mixing finished!');

                // Verify output file
                if (fs.existsSync(absoluteOutputPath)) {
                    const stats = fs.statSync(absoluteOutputPath);
                    if (stats.size === 0) {
                        logger.error('[mixAudioWithVideo] Mixed video file is empty (0 bytes)!');
                        try { fs.unlinkSync(absoluteOutputPath); } catch { /* ignore */ }
                        reject(new Error('Mixed video file is empty'));
                        return;
                    }
                } else {
                    logger.error('[mixAudioWithVideo] Mixed video file was not created!');
                    reject(new Error('Mixed video file not found'));
                    return;
                }

                const publicUrl = `/${path.relative(path.join(process.cwd(), 'public'), absoluteOutputPath)}`;
                resolve(publicUrl);
            })
            .save(absoluteOutputPath);
    });
}

/**
 * Extract video duration from a video file using ffprobe
 * Supports both local paths and remote URLs
 * For authenticated remote URLs (like GPTProto /content), downloads to temp file first
 */
export async function getVideoDuration(videoUrl: string): Promise<number | null> {
    let tempFilePath: string | null = null;
    try {
        const isRemote = videoUrl.startsWith('http://') || videoUrl.startsWith('https://');
        let absoluteVideoPath: string;

        if (isRemote) {
            // Check if this is an authenticated endpoint (like GPTProto /content)
            const needsAuth = videoUrl.includes('gptproto.com') && videoUrl.includes('/content');

            if (needsAuth) {
                // Download to temp file first since ffprobe may not support authenticated URLs
                const tempDir = path.join(process.cwd(), 'public', 'temp_frames');
                if (!fs.existsSync(tempDir)) {
                    fs.mkdirSync(tempDir, { recursive: true });
                }
                tempFilePath = path.join(tempDir, `duration_${Date.now()}_${Math.random().toString(36).substring(7)}.mp4`);

                const apiKey = process.env.GPTPROTO_API_KEY;
                const headers = apiKey ? { 'Authorization': apiKey } : undefined;

                logger.info(`[getVideoDuration] Downloading authenticated video to temp file for duration extraction`);
                try {
                    await downloadFile(videoUrl, tempFilePath, headers);
                    absoluteVideoPath = tempFilePath;
                } catch (error) {
                    logger.warn(`[getVideoDuration] Failed to download video for duration extraction:`, error instanceof Error ? error.message : String(error));
                    return null;
                }
            } else {
                // Try direct ffprobe on remote URL (may work for some URLs)
                absoluteVideoPath = videoUrl;
            }
        } else {
            // Resolve path to absolute filesystem path
            // resolvePath guarantees it returns an absolute path, so we don't need to verify again
            absoluteVideoPath = resolvePath(videoUrl);
            logger.info(`[getVideoDuration] Resolved path: ${videoUrl} -> ${absoluteVideoPath}`);
            
            // Verify file exists
            if (!fs.existsSync(absoluteVideoPath)) {
                logger.warn(`[getVideoDuration] Video file not found: ${absoluteVideoPath} (resolved from: ${videoUrl})`, {
                    input: videoUrl,
                    resolved: absoluteVideoPath,
                    cwd: process.cwd(),
                    publicDir: path.join(process.cwd(), 'public'),
                });
                return null;
            }
        }

        logger.info(`[getVideoDuration] Using absolute path for ffprobe: ${absoluteVideoPath}`);
        const data = await new Promise<ffmpeg.FfprobeData>((resolve, reject) => {
            ffmpeg.ffprobe(absoluteVideoPath, (err, data) => {
                if (err) {
                    logger.error(`[getVideoDuration] ffprobe error for path ${absoluteVideoPath} (original: ${videoUrl}):`, err);
                    reject(err);
                } else {
                    resolve(data);
                }
            });
        });

        const duration = data.format?.duration;
        if (duration && Number.isFinite(duration) && duration > 0) {
            return Math.round(duration * 100) / 100; // Round to 2 decimal places
        }

        return null;
    } catch (error) {
        logger.error(`[getVideoDuration] Failed to extract duration from ${videoUrl}:`, error);
        return null;
    } finally {
        // Clean up temp file if we created one
        if (tempFilePath && fs.existsSync(tempFilePath)) {
            try {
                fs.unlinkSync(tempFilePath);
            } catch (cleanupError) {
                logger.warn(`[getVideoDuration] Failed to cleanup temp file ${tempFilePath}:`, cleanupError);
            }
        }
    }
}

function parseFps(rate?: string): number | null {
    if (!rate) return null;
    const parts = rate.split("/");
    if (parts.length === 2) {
        const numerator = Number(parts[0]);
        const denominator = Number(parts[1]);
        if (Number.isFinite(numerator) && Number.isFinite(denominator) && denominator !== 0) {
            return numerator / denominator;
        }
        return null;
    }
    const value = Number(rate);
    return Number.isFinite(value) ? value : null;
}

async function getVideoStreamInfo(videoPath: string): Promise<{ width?: number; height?: number; fps?: number }> {
    try {
        const data = await new Promise<ffmpeg.FfprobeData>((resolve, reject) => {
            ffmpeg.ffprobe(videoPath, (err, metadata) => {
                if (err) reject(err);
                else resolve(metadata);
            });
        });
        const videoStream = data.streams.find((stream) => stream.codec_type === "video");
        if (!videoStream) return {};
        const fps = parseFps(videoStream.avg_frame_rate) ?? parseFps(videoStream.r_frame_rate) ?? null;
        const width = typeof videoStream.width === "number" ? videoStream.width : undefined;
        const height = typeof videoStream.height === "number" ? videoStream.height : undefined;
        return {
            width,
            height,
            fps: fps && Number.isFinite(fps) ? fps : undefined,
        };
    } catch (error) {
        logger.warn("[stitchVideos] Failed to probe video stream info:", error);
        return {};
    }
}

/**
 * Extract a frame from a video at a specific position (or 'last').
 */
export async function extractFrame(
    videoUrl: string,
    position: 'last' | number,
    outputFilename: string,
    outputDir: string
): Promise<string> {
    const isRemote = videoUrl.startsWith('http://') || videoUrl.startsWith('https://');
    const absoluteVideoPath = isRemote ? videoUrl : resolvePath(videoUrl);
    // Assume outputDir is relative to public
    const absoluteOutputDir = path.join(process.cwd(), 'public', outputDir);
    const absoluteOutputPath = path.join(absoluteOutputDir, outputFilename);

    if (!fs.existsSync(absoluteOutputDir)) {
        fs.mkdirSync(absoluteOutputDir, { recursive: true });
    }

    if (!isRemote && !fs.existsSync(absoluteVideoPath)) {
        throw new Error(`Video file not found: ${absoluteVideoPath}`);
    }

    // Get duration if 'last'
    let seekTime = 0;
    if (position === 'last') {
        const data = await new Promise<ffmpeg.FfprobeData>((resolve, reject) => {
            ffmpeg.ffprobe(absoluteVideoPath, (err, data) => {
                if (err) reject(err);
                else resolve(data);
            });
        });
        const duration = data.format.duration || 0;
        // Seek to slightly before end to ensure we get a frame
        seekTime = Math.max(0, duration - 0.1);
    } else {
        seekTime = position;
    }

    return new Promise((resolve, reject) => {
        ffmpeg(absoluteVideoPath)
            .seekInput(seekTime)
            .frames(1)
            .output(absoluteOutputPath)
            .on('end', () => {
                const publicUrl = `/${path.relative(path.join(process.cwd(), 'public'), absoluteOutputPath)}`;
                resolve(publicUrl);
            })
            .on('error', (err) => {
                logger.error('[extractFrame] Extract Frame Error:', err);
                reject(err);
            })
            .run();
    });
}

// Import shared utilities
import { prepareVideoInputs, cleanupTempFiles, checkVideoAudioPerInput } from "./videoStitcherUtils";

/**
 * Stitch multiple videos together (simple concat).
 * Returns the public URL of the stitched video.
 */
/**
 * Stitch multiple videos together using simple concat (fast, preserves audio).
 * Returns the public URL of the stitched video.
 */
export async function stitchVideos(
    videoUrls: string[],
    outputFilename: string,
    outputDir: string
): Promise<string> {
    const absoluteOutputDir = path.join(process.cwd(), 'public', outputDir);
    const absoluteOutputPath = path.join(absoluteOutputDir, outputFilename);

    if (!fs.existsSync(absoluteOutputDir)) {
        fs.mkdirSync(absoluteOutputDir, { recursive: true });
    }

    // Prepare video inputs
    logger.info(`[stitchVideos] Preparing ${videoUrls.length} video segments for stitching...`);
    const { validInputs, tempFiles } = await prepareVideoInputs(videoUrls, undefined, undefined, absoluteOutputDir);

    if (validInputs.length !== videoUrls.length) {
        cleanupTempFiles(tempFiles);
        throw new Error(`Segment count mismatch: expected ${videoUrls.length} segments, but only have ${validInputs.length} valid inputs`);
    }

    logger.info(`[stitchVideos] Successfully prepared ${validInputs.length} segments for stitching`);

    // Verify each segment's duration before stitching
    const segmentDurations: number[] = [];
    for (let i = 0; i < validInputs.length; i++) {
        try {
            const duration = await getVideoDuration(validInputs[i]);
            if (duration) {
                segmentDurations.push(duration);
                logger.info(`[stitchVideos] Segment ${i + 1}/${validInputs.length} duration: ${duration}s`);
            } else {
                logger.warn(`[stitchVideos] Could not extract duration for segment ${i + 1}`);
                segmentDurations.push(0);
            }
        } catch (err) {
            logger.error(`[stitchVideos] Failed to get duration for segment ${i + 1}:`, err);
            segmentDurations.push(0);
        }
    }

    const totalExpectedDuration = segmentDurations.reduce((sum, d) => sum + d, 0);
    logger.info(`[stitchVideos] Total expected duration from segments: ${totalExpectedDuration.toFixed(2)}s`);

    // Validate all segment durations
    const invalidSegments = segmentDurations.map((d, i) => ({ index: i, duration: d })).filter(item => {
        if (item.duration === null || item.duration === undefined || item.duration <= 0 || !Number.isFinite(item.duration)) {
            logger.error(`[stitchVideos] Invalid duration for segment ${item.index + 1}: ${item.duration}`);
            return true;
        }
        return false;
    });

    if (invalidSegments.length > 0) {
        cleanupTempFiles(tempFiles);
        throw new Error(`Invalid segment durations: ${invalidSegments.length} segments have invalid durations. First invalid: segment ${invalidSegments[0].index + 1} = ${invalidSegments[0].duration}s. Total from ${videoUrls.length} segments: ${totalExpectedDuration.toFixed(2)}s`);
    }

    if (totalExpectedDuration < 1) {
        cleanupTempFiles(tempFiles);
        throw new Error(`Invalid segment durations: total expected duration is ${totalExpectedDuration.toFixed(2)}s`);
    }

    const primaryStream = await getVideoStreamInfo(validInputs[0]);
    const targetWidth = primaryStream.width && primaryStream.width > 0 ? Math.round(primaryStream.width) : 1920;
    const targetHeight = primaryStream.height && primaryStream.height > 0 ? Math.round(primaryStream.height) : 1080;
    const targetFpsRaw = primaryStream.fps && primaryStream.fps > 0 ? primaryStream.fps : 30;
    const targetFps = Math.min(Math.max(Math.round(targetFpsRaw), 1), 60);

    // Store segmentDurations in a variable accessible to the callback
    const expectedDurations = segmentDurations;

    return new Promise((resolve, reject) => {
        // Re-encode with unified frame rate/time base to avoid micro-stutters at segment boundaries.
        const cmd = ffmpeg();
        validInputs.forEach((input) => cmd.input(input));

        const filterParts: string[] = [];
        const videoNodes: string[] = [];
        const audioNodes: string[] = [];
        const fpsValue = targetFps;

        const audioInfoPromise = checkVideoAudioPerInput(validInputs, segmentDurations);

        for (let i = 0; i < validInputs.length; i++) {
            filterParts.push(
                `[${i}:v]fps=${fpsValue},scale=${targetWidth}:${targetHeight}:force_original_aspect_ratio=decrease,` +
                `pad=${targetWidth}:${targetHeight}:(ow-iw)/2:(oh-ih)/2,setsar=1,settb=1/${fpsValue},setpts=N/${fpsValue}/TB[v${i}]`
            );
            videoNodes.push(`[v${i}]`);
        }

        audioInfoPromise.then((audioInfo) => {
            const hasAnyAudio = audioInfo.some((info) => info.hasAudio);
            if (hasAnyAudio) {
                for (let i = 0; i < audioInfo.length; i++) {
                    const duration = segmentDurations[i] && segmentDurations[i] > 0 ? segmentDurations[i] : 5;
                    if (audioInfo[i].hasAudio) {
                        filterParts.push(
                            `[${i}:a]atrim=0:${duration},asetpts=PTS-STARTPTS,` +
                            `aresample=async=1:min_hard_comp=0.100:first_pts=0[a${i}]`
                        );
                    } else {
                        filterParts.push(
                            `anullsrc=r=44100:cl=stereo:d=${duration},asetpts=PTS-STARTPTS[a${i}]`
                        );
                    }
                    audioNodes.push(`[a${i}]`);
                }
                // Build concat filter input: must be [v0][a0][v1][a1]... (alternating), not [v0][v1][a0][a1]
                const concatInputs = [];
                for (let i = 0; i < validInputs.length; i++) {
                    concatInputs.push(`[v${i}]`);
                    concatInputs.push(`[a${i}]`);
                }
                filterParts.push(
                    `${concatInputs.join('')}concat=n=${validInputs.length}:v=1:a=1[v_out][a_out]`
                );
                cmd.outputOptions([
                    '-filter_complex', filterParts.join(';'),
                    '-map', '[v_out]',
                    '-map', '[a_out]',
                    '-c:v', 'libx264',
                    '-preset', 'medium',
                    '-crf', '23',
                    '-pix_fmt', 'yuv420p',
                    '-r', String(fpsValue),
                    '-c:a', 'aac',
                    '-b:a', '192k',
                    '-movflags', '+faststart'
                ]);
            } else {
                filterParts.push(`${videoNodes.join("")}concat=n=${validInputs.length}:v=1:a=0[v_out]`);
                cmd.outputOptions([
                    '-filter_complex', filterParts.join(';'),
                    '-map', '[v_out]',
                    '-c:v', 'libx264',
                    '-preset', 'medium',
                    '-crf', '23',
                    '-pix_fmt', 'yuv420p',
                    '-r', String(fpsValue),
                    '-movflags', '+faststart'
                ]);
            }

            // Log filter for debugging
            const filterComplexStr = filterParts.join(';');
            logger.info(`[stitchVideos] Filter complex (${filterParts.length} parts, ${filterComplexStr.length} chars)`);
            if (process.env.NODE_ENV === 'development' || filterComplexStr.length > 5000) {
                logger.info(`[stitchVideos] Filter string: ${filterComplexStr}`);
            }

            cmd.output(absoluteOutputPath)
                .on('end', async () => {
                    cleanupTempFiles(tempFiles);

                    // Verify stitched video duration
                    try {
                        const stitchedDuration = await getVideoDuration(absoluteOutputPath);
                        if (stitchedDuration) {
                            const totalExpected = expectedDurations.reduce((sum, d) => sum + d, 0);
                            const durationDiff = Math.abs(stitchedDuration - totalExpected);
                            logger.info(`[stitchVideos] Stitched video duration: ${stitchedDuration}s (expected ~${totalExpected.toFixed(2)}s from ${videoUrls.length} segments)`);
                            if (durationDiff > 1) {
                                logger.warn(`[stitchVideos] WARNING: Stitched duration differs from expected by ${durationDiff.toFixed(2)}s! Segment durations were: ${expectedDurations.map(d => d.toFixed(2)).join('s, ')}s`);
                            }
                        } else {
                            logger.warn(`[stitchVideos] Could not extract duration from stitched video`);
                        }
                    } catch (durationErr) {
                        logger.warn(`[stitchVideos] Failed to verify stitched video duration:`, durationErr);
                    }

                    const publicUrl = `/${path.relative(path.join(process.cwd(), 'public'), absoluteOutputPath)}`;
                    resolve(publicUrl);
                })
                .on('error', (err) => {
                    cleanupTempFiles(tempFiles);
                    logger.error('[stitchVideos] Stitch Videos Error:', err);
                    reject(err);
                })
                .run();
        }).catch((err) => {
            cleanupTempFiles(tempFiles);
            logger.error('[stitchVideos] Stitch Videos Error:', err);
            reject(err);
        });
    });
}
