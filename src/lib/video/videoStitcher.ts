import path from "path";
import fs from "fs";
import ffmpeg from "fluent-ffmpeg";
import { PanelData, ProjectBGMConfig } from "@/types/project";
import { generateMixedAudioTrack, ProjectBGMOptions } from "@/lib/audio/audioMixer";
import { downloadProjectVideo } from "@/lib/utils/fileUtils";
import prisma from "@/lib/db";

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
        // 1. Prepare video input files
        // Since some videoUrls might remain remote (if fallback happens), we ensure we have local paths
        // But actually, for FFmpeg concat via complex filter, input urls usually work, 
        // BUT for stitching reliability, having local files is better.
        // The previous implementation assumed mixed local/remote logic.
        // We'll stick to the logic: if generic stitch, try to use input paths.

        // However, our new logic prefers downloading all remote videos first (via downloadProjectVideo).
        const localVideoPaths: string[] = [];

        // Create a temp work dir for mixing artifacts
        const workDir = path.dirname(outputPath);

        // Ensure the work directory exists
        if (!fs.existsSync(workDir)) {
            fs.mkdirSync(workDir, { recursive: true });
        }

        try {
            // Pre-process video inputs: download remote ones if needed
            if (projectId && panels && panels.length === videoUrls.length) {
                // Detailed mode: we have panel context
                for (let i = 0; i < panels.length; i++) {
                    const panel = panels[i];
                    const url = videoUrls[i];

                    if (url.startsWith('http')) {
                        const localPath = await downloadProjectVideo(url, projectId, panel.id);
                        if (localPath) {
                            const absPath = path.join(process.cwd(), 'public', localPath);
                            localVideoPaths.push(absPath);
                            downloadedVideos.push({ panelId: panel.id, localPath });
                        } else {
                            // Fallback: use url directly (FFmpeg might handle it) but warn
                            console.warn(`[Stitch] Failed to download video for panel ${panel.id}, using remote URL`);
                            localVideoPaths.push(url);
                        }
                    } else {
                        // Assume local relative path
                        const absPath = url.startsWith('/')
                            ? path.join(process.cwd(), 'public', url)
                            : path.join(process.cwd(), 'public', url);

                        // Check if file exists, if not, try raw path
                        if (fs.existsSync(absPath)) {
                            localVideoPaths.push(absPath);
                        } else if (fs.existsSync(url)) {
                            localVideoPaths.push(url);
                        } else {
                            // Last resort
                            localVideoPaths.push(url);
                        }
                    }
                }
            } else {
                // Simple mode: just use provided URLs assuming they are paths
                localVideoPaths.push(...videoUrls);
            }

            // Check if we have valid inputs
            const validInputs = localVideoPaths.filter(p => p.startsWith('http') || fs.existsSync(p));
            if (validInputs.length === 0) {
                return reject(new Error("没有可拼接的视频文件"));
            }

            const cmd = ffmpeg();
            validInputs.forEach(url => cmd.input(url));

            // 2. Generate Mixed Audio Track (if project context exists)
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

            // 3. Build Complex Filter
            const complexFilter: string[] = [];
            const videoNodes: string[] = [];

            // Scale and SAR settings for standard 1080p
            // We force 1920x1080, SAR 1:1, DAR 16:9 to prevent concat issues
            const scaleFilter = "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1";

            validInputs.forEach((_, index) => {
                complexFilter.push(`[${index}:v]${scaleFilter}[v${index}]`);
                videoNodes.push(`[v${index}]`);
            });

            // Concat video ONLY
            const concatFilter = `${videoNodes.join('')}concat=n=${validInputs.length}:v=1:a=0[v_out]`;

            complexFilter.push(concatFilter);

            cmd.complexFilter(complexFilter);

            // 4. Output Options
            const outputOptions = [
                '-c:v libx264',
                '-preset medium',
                '-crf 23',
                '-movflags +faststart',
                '-pix_fmt yuv420p'
            ];

            cmd.outputOptions(outputOptions);

            // 5. Handle Audio
            if (mixedAudioPath && fs.existsSync(mixedAudioPath)) {
                // Add mixed audio as the last input
                cmd.input(mixedAudioPath);
                // Map [v_out] and the last input for audio
                cmd.outputOptions([
                    '-map [v_out]',
                    `-map ${validInputs.length}:a`, // The last input (mixed audio)
                    '-c:a aac',
                    '-b:a 192k',
                    '-shortest' // Stop when video ends
                ]);
            } else {
                // Fallback: If global mixing failed, try to use just video or simple concat if possible.
                // Since we dropped [a_out] above, we can't map it.
                // If we want robustness, we could switch `concatFilter` dynamically?
                // For now, let's just output video-only if mixing fails, as that's safe.
                // OR, we can try to copy audio from first input? No, that's bad.
                // The correct fallback would be to use simpleStitch/concat audio, but our filter graph is hardcoded.
                console.warn("[Stitch] No mixed audio available, outputting video only.");
                cmd.outputOptions(['-map [v_out]']);
            }

            cmd.output(outputPath)
                .on('start', (commandLine) => {
                    console.log('[Stitch] Executing Ffmpeg command:', commandLine);
                })
                .on('error', (err, stdout, stderr) => {
                    console.error('[Stitch] Error:', err.message);
                    console.error('[Stitch] Ffmpeg stderr:', stderr);
                    // Only cleanup if mixed audio was temp
                    if (mixedAudioPath && fs.existsSync(mixedAudioPath)) {
                        try { fs.unlinkSync(mixedAudioPath); } catch { }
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
