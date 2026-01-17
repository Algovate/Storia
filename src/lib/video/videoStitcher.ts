import path from "path";
import fs from "fs";
import ffmpeg, { FfmpegCommand } from "fluent-ffmpeg";
import { PanelData, EpisodeBGMConfig } from "@/types/episode";
import { generateMixedAudioTrack, EpisodeBGMOptions } from "@/lib/audio/audioMixer";
import prisma from "@/lib/infra/db";
import {
    prepareVideoInputs,
    checkVideoAudioPerInput,
    cleanupTempFiles,
} from "./videoStitcherUtils";
import { logger } from "@/lib/infra/logger"; // Import logger
import { getVideoConfig } from "@/lib/config/server";

// ============================================================================
// Constants (Loaded from Config)
// ============================================================================

// We'll lazy load these in functions, or access them via a getter to ensure config is loaded.
// For performance in loops, it might be better to fetch once at function start.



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

        logger.warn(`[Stitch] Episode BGM trackId ${bgmConfig.trackId} not found or not ready`);
        return undefined;
    } catch (parseErr) {
        logger.warn('[Stitch] Failed to parse bgmConfig:', parseErr as Error);
        return undefined;
    }
}

async function fetchEpisodeTransitionDuration(episodeId: string): Promise<number | null> {
    const episode = await prisma.episode.findUnique({
        where: { id: episodeId },
        select: { videoGenerationConfig: true },
    });

    if (!episode?.videoGenerationConfig) return null;

    try {
        const config = JSON.parse(episode.videoGenerationConfig) as { transitionDuration?: number | null };
        if (typeof config.transitionDuration === "number" && Number.isFinite(config.transitionDuration)) {
            return config.transitionDuration;
        }
    } catch {
        logger.warn("[Stitch] Failed to parse videoGenerationConfig for transitionDuration");
    }

    return null;
}

function normalizeTransitionDuration(value: number | null): number {
    const config = getVideoConfig().stitching;
    if (value === null || !Number.isFinite(value)) return config.default_transition_duration;
    if (value <= 0) return 0;
    return Math.min(Math.max(value, config.min_transition_duration), config.max_transition_duration);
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

    const config = getVideoConfig().encoding;
    for (let i = 0; i < inputCount; i++) {
        filterParts.push(`[${i}:v]${config.scale_filter}[v${i}]`);
        videoNodes.push(`v${i}`);
    }

    return { filterParts, videoNodes };
}

function formatDuration(value: number): string {
    return Math.max(0, value).toFixed(3);
}

function resolveTransitionType(type: string | null | undefined): string | null {
    switch (type) {
        case "fade":
            return "fade";
        case "dissolve":
            return "dissolve";
        case "wipe":
            return "wipeleft";
        case "cut":
        case null:
        case undefined:
            return null;
        default:
            return "fade";
    }
}

function buildVideoOutput(
    videoNodes: string[],
    inputDurations: number[],
    filterParts: string[],
    useTransitions: boolean,
    transitionSpecs: Array<{ type: string | null; duration: number }>
): string {
    const config = getVideoConfig().stitching;

    // Validate inputs
    if (videoNodes.length === 0) {
        throw new Error('[Stitch] No video nodes to build output');
    }

    if (videoNodes.length !== inputDurations.length) {
        throw new Error(`[Stitch] Video nodes (${videoNodes.length}) and durations (${inputDurations.length}) count mismatch`);
    }

    if (!useTransitions || videoNodes.length < 2) {
        const videoInputs = videoNodes.map(node => `[${node}]`).join('');
        filterParts.push(`${videoInputs}concat=n=${videoNodes.length}:v=1:a=0[v_out]`);
        return "v_out";
    }

    let currentLabel = videoNodes[0];
    let currentDuration = inputDurations[0];

    for (let i = 1; i < videoNodes.length; i++) {
        const nextLabel = videoNodes[i];
        const transition = transitionSpecs[i - 1];
        const transitionType = transition?.type ?? "fade";
        const transitionDuration = Math.max(config.cut_duration, transition?.duration ?? config.cut_duration);
        const outputLabel = i === videoNodes.length - 1 ? "v_out" : `vxf${i}`;
        const offset = currentDuration - transitionDuration;

        // Validate offset before building filter
        if (offset < 0) {
            logger.error(`[Stitch] Invalid offset at segment ${i}: offset=${offset}, currentDuration=${currentDuration}, transitionDuration=${transitionDuration}`);
            throw new Error(`Invalid transition offset: ${offset.toFixed(3)}s. Video ${i - 1} (${currentDuration.toFixed(3)}s) is too short for transition (${transitionDuration.toFixed(3)}s).`);
        }

        filterParts.push(
            `[${currentLabel}][${nextLabel}]xfade=transition=${transitionType}:duration=${formatDuration(transitionDuration)}:offset=${formatDuration(offset)}[${outputLabel}]`
        );
        currentDuration = currentDuration + inputDurations[i] - transitionDuration;
        currentLabel = outputLabel;
    }

    return "v_out";
}

/**
 * Build audio filters based on per-input audio availability
 */
function buildAudioOutput(
    audioPerInput: boolean[],
    inputDurations: Array<number | null>,
    filterParts: string[],
    useTransitions: boolean,
    transitionSpecs: Array<{ type: string | null; duration: number }>
): { hasAudio: boolean; audioOutLabel: string | null } {
    const config = getVideoConfig().stitching;
    const anyHasAudio = audioPerInput.some(Boolean);

    if (!anyHasAudio) {
        return { hasAudio: false, audioOutLabel: null };
    }

    const audioNodes: string[] = [];
    audioPerInput.forEach((hasAudio, index) => {
        if (hasAudio) {
            filterParts.push(`[${index}:a]anull[a${index}]`);
        } else {
            const duration = inputDurations[index];
            const safeDuration = duration && duration > 0 ? duration : 5;
            filterParts.push(`anullsrc=r=44100:cl=stereo:d=${formatDuration(safeDuration)}[a${index}]`);
        }
        audioNodes.push(`a${index}`);
    });

    if (!useTransitions || audioNodes.length < 2) {
        const audioInputs = audioNodes.map(node => `[${node}]`).join('');
        filterParts.push(`${audioInputs}concat=n=${audioNodes.length}:v=0:a=1[a_out]`);
        return { hasAudio: true, audioOutLabel: "a_out" };
    }

    let currentLabel = audioNodes[0];
    for (let i = 1; i < audioNodes.length; i++) {
        const transition = transitionSpecs[i - 1];
        const transitionDuration = Math.max(config.cut_duration, transition?.duration ?? config.cut_duration);
        const outputLabel = i === audioNodes.length - 1 ? "a_out" : `axf${i}`;
        filterParts.push(
            `[${currentLabel}][${audioNodes[i]}]acrossfade=d=${formatDuration(transitionDuration)}:c1=tri:c2=tri[${outputLabel}]`
        );
        currentLabel = outputLabel;
    }

    return { hasAudio: true, audioOutLabel: "a_out" };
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
    validInputCount: number,
    audioOutLabel: string | null
): AudioOutputConfig {
    const encoding = getVideoConfig().encoding;
    const baseVideoOptions = [
        '-c:v', encoding.video_codec,
        '-preset', encoding.preset,
        '-crf', encoding.crf,
        '-movflags', encoding.mov_flags,
        '-pix_fmt', encoding.pixel_format,
    ];
    const audioCodecOptions = [
        '-c:a', encoding.audio_codec,
        '-b:a', encoding.audio_bitrate,
    ];

    const mixedAudioExists = mixedAudioPath && fs.existsSync(mixedAudioPath);

    // Case 1: Mix original video audio with additional audio (BGM/SFX)
    if (hasInputAudio && mixedAudioExists && audioOutLabel) {
        const mixedAudioIndex = validInputCount;
        const finalFilter = `${filterComplexStr};[${audioOutLabel}][${mixedAudioIndex}:a]amix=inputs=2:duration=first:dropout_transition=0[a_final]`;

        return {
            filterComplexStr: finalFilter,
            outputOptions: [
                '-filter_complex', finalFilter,
                ...baseVideoOptions,
                '-map', '[v_out]',
                '-map', '[a_final]',
                ...audioCodecOptions,
                '-shortest'
            ],
            needsAudioInput: true,
        };
    }

    // Case 2: Use original video audio tracks only
    if (hasInputAudio && audioOutLabel) {
        return {
            filterComplexStr,
            outputOptions: [
                '-filter_complex', filterComplexStr,
                ...baseVideoOptions,
                '-map', '[v_out]',
                '-map', `[${audioOutLabel}]`,
                ...audioCodecOptions,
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
                ...baseVideoOptions,
                '-map', '[v_out]',
                `-map`, `${validInputCount}:a`,
                ...audioCodecOptions,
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
            ...baseVideoOptions,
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
                logger.error('[Stitch] Error:', err as Error);
                logger.error('[Stitch] Ffmpeg stderr:', { stderr });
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
    const config = getVideoConfig().stitching;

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
            logger.error("[Stitch] Global mixing failed, falling back to concat:", e as Error);
        }
    }

    const episodeTransitionDuration = episodeId ? await fetchEpisodeTransitionDuration(episodeId) : null;
    const transitionDuration = normalizeTransitionDuration(episodeTransitionDuration);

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
    const inputDurations = audioInfo.map((info, index) => info.duration ?? fallbackDurations[index] ?? null);
    const transitionTypes = panels && panels.length === validInputs.length
        ? panels.slice(0, -1).map((panel) => panel.transitionType ?? "cut")
        : Array.from({ length: Math.max(0, validInputs.length - 1) }, () => "fade");
    const transitionSpecs = transitionTypes.map((type) => {
        const mappedType = resolveTransitionType(type);
        return {
            type: mappedType,
            duration: mappedType ? transitionDuration : 0,
        };
    });
    // Validate all durations before proceeding
    const invalidDurations = inputDurations.map((d, i) => ({ index: i, duration: d })).filter(item => {
        if (item.duration === null || item.duration === undefined || item.duration <= 0 || !Number.isFinite(item.duration)) {
            logger.error(`[Stitch] Invalid duration for input ${item.index}: ${item.duration}`);
            return true;
        }
        return false;
    });

    if (invalidDurations.length > 0) {
        throw new Error(`Invalid video durations found for ${invalidDurations.length} inputs. Cannot safely build filters. First invalid: input ${invalidDurations[0].index} = ${invalidDurations[0].duration}`);
    }

    const maxTransitionDuration = transitionSpecs.reduce((max, spec) => Math.max(max, spec.duration), 0);
    const transitionSafetyMargin = config.transition_safety_margin;
    const useTransitions = transitionDuration > 0
        && validInputs.length > 1
        && maxTransitionDuration > 0
        && inputDurations.every((duration) =>
            typeof duration === "number"
            && duration > 0
            && duration > (maxTransitionDuration + transitionSafetyMargin)
        );

    // Log transition decision
    if (!useTransitions && validInputs.length > 1) {
        const reason = transitionDuration <= 0 ? 'transitionDuration=0' :
            maxTransitionDuration <= 0 ? 'no valid transitions' :
                'insufficient video durations for safe transitions';
        logger.warn(`[Stitch] Transitions disabled. Reason: ${reason}. Will use simple concat.`);
    } else if (useTransitions) {
        logger.info(`[Stitch] Using transitions: duration=${transitionDuration}s, maxTransition=${maxTransitionDuration}s`);
    }

    buildVideoOutput(videoNodes, inputDurations as number[], filterParts, useTransitions, transitionSpecs);
    const { hasAudio, audioOutLabel } = buildAudioOutput(audioPerInput, inputDurations, filterParts, useTransitions, transitionSpecs);
    const filterComplexStr = filterParts.join(';');

    // Log the complete filter for debugging
    logger.info(`[Stitch] Filter complex (${filterParts.length} parts, ${filterComplexStr.length} chars)`);
    if (process.env.NODE_ENV === 'development' || filterComplexStr.length > 10000) {
        logger.debug(`[Stitch] Filter string: ${filterComplexStr}`);
    }

    // Validate filter string length (FFmpeg has limits)
    if (filterComplexStr.length > config.warn_filter_complex_length) {
        logger.warn(`[Stitch] Very long filter string: ${filterComplexStr.length} chars. This may cause issues.`);
    }

    if (filterComplexStr.length > config.max_filter_complex_length) { // Hard limit
        throw new Error(`Filter string too long: ${filterComplexStr.length} chars (Limit: ${config.max_filter_complex_length}). Reduce number of panels or transitions.`);
    }

    // 6. Configure audio output options
    const audioConfig = configureAudioOutput(hasAudio, mixedAudioPath, filterComplexStr, validInputs.length, audioOutLabel);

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
