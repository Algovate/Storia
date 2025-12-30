import path from "path";
import fs from "fs";
import ffmpeg from "fluent-ffmpeg";
import { PanelData, ProjectBGMConfig } from "@/types/project";
import { generateMixedAudioTrack, ProjectBGMOptions } from "@/lib/audio/audioMixer";
import prisma from "@/lib/db";
import {
    prepareVideoInputs,
    checkVideoAudioPerInput,
    cleanupTempFiles,
} from "./videoStitcherUtils";

// ============================================================================
// Video Utility Functions
// ============================================================================

/**
 * Stitch multiple videos into one with complex audio mixing (Speech + BGM + SFX)
 * @param videoUrls List of panel video URLs
 * @param outputPath Destination file path
 * @param renderSpec Optional RenderSpec to drive audio mixing (if null, falls back to simple stitch)
 */
export async function stitchVideo(
    videoUrls: string[],
    outputPath: string,
    projectId?: string,
    panels?: PanelData[]
): Promise<{ downloadedVideos: Array<{ panelId: string; localPath: string }> }> {
    const downloadedVideos: Array<{ panelId: string; localPath: string }> = [];

    return new Promise(async (resolve, reject) => {
        // Create a temp work dir for mixing artifacts
        const workDir = path.dirname(outputPath);

        // Ensure the work directory exists
        if (!fs.existsSync(workDir)) {
            fs.mkdirSync(workDir, { recursive: true });
        }

        let tempFiles: string[] = [];

        try {
            // 1. Prepare video input files
            const { validInputs, tempFiles: tempFilesFromPrep, downloadedVideos: prepDownloaded } =
                await prepareVideoInputs(videoUrls, projectId, panels, workDir);

            tempFiles = tempFilesFromPrep;
            downloadedVideos.push(...prepDownloaded);

            const cmd = ffmpeg();
            validInputs.forEach(url => cmd.input(url));

            // 3. Generate Mixed Audio Track (if project context exists)
            // Restore high robustness global mixing
            let mixedAudioPath: string | null = null;
            if (projectId && panels) {
                try {
                    // Fetch project BGM config
                    let projectBGM: ProjectBGMOptions | undefined;

                    const project = await prisma.project.findUnique({
                        where: { id: projectId },
                        select: { bgmConfig: true },
                    });

                    if (project?.bgmConfig) {
                        try {
                            const bgmConfig = JSON.parse(project.bgmConfig) as ProjectBGMConfig;

                            if (bgmConfig.enabled && bgmConfig.trackId) {
                                // Find the audio URL from AsyncTask
                                const bgmTask = await prisma.asyncTask.findFirst({
                                    where: {
                                        externalId: bgmConfig.trackId,
                                        status: 'SUCCEEDED',
                                    },
                                    select: { resultUrl: true },
                                });

                                if (bgmTask?.resultUrl) {
                                    projectBGM = {
                                        config: bgmConfig,
                                        audioUrl: bgmTask.resultUrl,
                                    };
                                    console.log(`[Stitch] Using project BGM: ${bgmTask.resultUrl}`);
                                } else {
                                    console.warn(`[Stitch] Project BGM trackId ${bgmConfig.trackId} not found or not ready`);
                                }
                            }
                        } catch (parseErr) {
                            console.warn('[Stitch] Failed to parse bgmConfig:', parseErr);
                        }
                    }

                    mixedAudioPath = await generateMixedAudioTrack(panels, projectId, workDir, projectBGM);
                } catch (e) {
                    console.error("[Stitch] Global mixing failed, falling back to concat:", e);
                }
            }

            // 4. Build Complex Filter as a single string
            // Using raw -filter_complex option instead of fluent-ffmpeg's complexFilter()
            // to avoid filter graph re-parsing issues
            const filterParts: string[] = [];
            const videoNodes: string[] = [];

            // Scale and SAR settings for standard 1080p
            const scaleFilter = "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1";

            validInputs.forEach((_, index) => {
                filterParts.push(`[${index}:v]${scaleFilter}[v${index}]`);
                videoNodes.push(`[v${index}]`);
            });

            // 2. Check which input videos have audio streams (per-input check)
            const audioPerInput = await checkVideoAudioPerInput(validInputs);
            const anyHasAudio = audioPerInput.some(hasAudio => hasAudio);

            // Build audio filters and concat
            const audioNodes: string[] = [];
            let filterComplexStr: string;

            if (anyHasAudio) {
                validInputs.forEach((_, index) => {
                    if (audioPerInput[index]) {
                        filterParts.push(`[${index}:a]anull[a${index}]`);
                    } else {
                        filterParts.push(`anullsrc=r=44100:cl=stereo[a${index}]`);
                        console.log(`[Stitch] Input ${index} has no audio, generating silent track`);
                    }
                    audioNodes.push(`[a${index}]`);
                });

                // Build interleaved concat: [v0][a0][v1][a1]...[vN][aN]concat=n=N:v=1:a=1
                const interleavedNodes: string[] = [];
                for (let i = 0; i < validInputs.length; i++) {
                    interleavedNodes.push(videoNodes[i]);
                    interleavedNodes.push(audioNodes[i]);
                }
                filterParts.push(`${interleavedNodes.join('')}concat=n=${validInputs.length}:v=1:a=1[v_out][a_out]`);

                // Join all filter parts with semicolons
                filterComplexStr = filterParts.join(';');
            } else {
                // No input audio - only concat video
                filterParts.push(`${videoNodes.join('')}concat=n=${validInputs.length}:v=1:a=0[v_out]`);
                filterComplexStr = filterParts.join(';');
            }

            const hasInputAudio = anyHasAudio;

            // 5. Handle Audio - build final output options
            if (hasInputAudio && mixedAudioPath && fs.existsSync(mixedAudioPath)) {
                // Mix original video audio with additional audio (BGM/SFX)
                cmd.input(mixedAudioPath);
                const mixedAudioIndex = validInputs.length;

                // Add amix filter to final filter string
                filterComplexStr += `;[a_out][${mixedAudioIndex}:a]amix=inputs=2:duration=longest:dropout_transition=0[a_final]`;

                cmd.outputOptions([
                    '-filter_complex', filterComplexStr,
                    '-c:v', 'libx264',
                    '-preset', 'medium',
                    '-crf', '23',
                    '-movflags', '+faststart',
                    '-pix_fmt', 'yuv420p',
                    '-map', '[v_out]',
                    '-map', '[a_final]',
                    '-c:a', 'aac',
                    '-b:a', '192k',
                    '-shortest'
                ]);
                console.log("[Stitch] Mixing original video audio with BGM/SFX audio");
            } else {
                // Handle audio output based on availability
                if (hasInputAudio) {
                    cmd.outputOptions([
                        '-filter_complex', filterComplexStr,
                        '-c:v', 'libx264',
                        '-preset', 'medium',
                        '-crf', '23',
                        '-movflags', '+faststart',
                        '-pix_fmt', 'yuv420p',
                        '-map', '[v_out]',
                        '-map', '[a_out]',
                        '-c:a', 'aac',
                        '-b:a', '192k'
                    ]);
                    console.log("[Stitch] Using original video audio tracks only");
                } else if (mixedAudioPath && fs.existsSync(mixedAudioPath)) {
                    cmd.input(mixedAudioPath);
                    cmd.outputOptions([
                        '-filter_complex', filterComplexStr,
                        '-c:v', 'libx264',
                        '-preset', 'medium',
                        '-crf', '23',
                        '-movflags', '+faststart',
                        '-pix_fmt', 'yuv420p',
                        '-map', '[v_out]',
                        `-map`, `${validInputs.length}:a`,
                        '-c:a', 'aac',
                        '-b:a', '192k',
                        '-shortest'
                    ]);
                    console.log("[Stitch] Using mixed audio only (no original video audio)");
                } else {
                    cmd.outputOptions([
                        '-filter_complex', filterComplexStr,
                        '-c:v', 'libx264',
                        '-preset', 'medium',
                        '-crf', '23',
                        '-movflags', '+faststart',
                        '-pix_fmt', 'yuv420p',
                        '-map', '[v_out]'
                    ]);
                    console.warn("[Stitch] No audio available, outputting video only.");
                }
            }

            cmd.output(outputPath)
                .on('start', (commandLine) => {
                    console.log('[Stitch] Executing Ffmpeg command:', commandLine);
                })
                .on('error', (err, stdout, stderr) => {
                    console.error('[Stitch] Error:', err.message);
                    console.error('[Stitch] Ffmpeg stderr:', stderr);
                    // Cleanup temp files
                    cleanupTempFiles(tempFiles);
                    if (mixedAudioPath && fs.existsSync(mixedAudioPath)) {
                        cleanupTempFiles([mixedAudioPath]);
                    }
                    reject(err);
                })
                .on('end', () => {
                    console.log('[Stitch] Video created successfully:', outputPath);
                    if (mixedAudioPath && fs.existsSync(mixedAudioPath)) {
                        try { fs.unlinkSync(mixedAudioPath); } catch { }
                    }
                    resolve({ downloadedVideos });
                })
                .run();

        } catch (error) {
            reject(error);
        }
    });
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
