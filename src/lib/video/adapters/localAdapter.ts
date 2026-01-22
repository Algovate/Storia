/**
 * Local FFmpeg Adapter
 *
 * Fallback adapter using FFmpeg for "Ken Burns" style motion.
 * Used when no AI video model is available.
 */

import { registerAdapter, type VideoAdapter, type GenerationResult, type AdapterCapabilities } from './index';
import type { VideoShotSpec } from '@/types/shotSpec';
import ffmpeg from 'fluent-ffmpeg';
import ffmpegInstaller from '@ffmpeg-installer/ffmpeg';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { getStorageVideoPath } from '@/lib/config/server';

ffmpeg.setFfmpegPath(ffmpegInstaller.path);

// =============================================================================
// Local FFmpeg Adapter
// =============================================================================

export class LocalFfmpegAdapter implements VideoAdapter {
    name = 'local-ffmpeg';

    async generate(spec: VideoShotSpec): Promise<GenerationResult> {
        try {
            const { inputs, parameters } = spec;
            const { startImage } = inputs;
            const { duration, cameraMotion } = parameters;

            // Local FFmpeg adapter requires a start image
            if (!startImage) {
                return {
                    success: false,
                    error: 'Local FFmpeg adapter requires a start image',
                };
            }

            // Resolve image path
            const absoluteImagePath = this.resolvePath(startImage);
            if (!fs.existsSync(absoluteImagePath)) {
                return {
                    success: false,
                    error: `Image not found: ${absoluteImagePath}`,
                };
            }

            // Generate output path using configured storage path
            const videoStoragePath = getStorageVideoPath();
            const outputDir = path.join(process.cwd(), videoStoragePath, 'generated');
            if (!fs.existsSync(outputDir)) {
                fs.mkdirSync(outputDir, { recursive: true });
            }
            const outputFilename = `shot_${spec.id}_${Date.now()}.mp4`;
            const outputPath = path.join(outputDir, outputFilename);

            // Build video filter based on camera motion
            const filter = this.buildVideoFilter(cameraMotion, duration);

            // Generate video
            await this.runFfmpeg(absoluteImagePath, outputPath, duration, filter);

            // Return public URL (relative to public directory)
            // Remove 'public/' prefix from storage path to get public URL path
            const publicPath = videoStoragePath.replace(/^public\/?/, '');
            const publicUrl = `/${publicPath}/generated/${outputFilename}`;
            return {
                success: true,
                assetUrl: publicUrl,
                metadata: {
                    duration,
                    cameraMotion,
                    model: this.name,
                },
            };
        } catch (error) {
            return {
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error',
            };
        }
    }

    getCapabilities(): AdapterCapabilities {
        return {
            supportsKeyframeConstraint: false, // FFmpeg doesn't interpolate between frames
            supportsEndFrame: false, // Local FFmpeg adapter doesn't support end frames
            maxDuration: 30,
            minDuration: 1,
            asyncGeneration: false,
            resolutions: ['1280x720', '1920x1080'],
        };
    }

    // ===========================================================================
    // Private Helpers
    // ===========================================================================

    private resolvePath(inputPath: string): string {
        if (inputPath.startsWith('/')) {
            if (fs.existsSync(inputPath)) {
                return inputPath;
            }
            return path.join(process.cwd(), 'public', inputPath);
        }
        return inputPath;
    }

    private buildVideoFilter(motion: string | undefined, duration: number): string {
        // Base scaling and output size
        const scale = 'scale=1280:720';
        const totalFrames = Math.floor(duration * 30);

        switch (motion) {
            case 'zoom_in':
                return `${scale},zoompan=z='min(zoom+0.002,1.5)':d=${totalFrames}:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`;
            case 'zoom_out':
                return `${scale},zoompan=z='if(eq(on,1),1.5,max(zoom-0.002,1))':d=${totalFrames}:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`;
            case 'pan_left':
                return `${scale},zoompan=z='1.1':d=${totalFrames}:x='iw*0.1-on*(iw*0.1/${totalFrames})':y='(ih-oh)/2'`;
            case 'pan_right':
                return `${scale},zoompan=z='1.1':d=${totalFrames}:x='on*(iw*0.1/${totalFrames})':y='(ih-oh)/2'`;
            case 'shake':
                // Subtle shake effect
                return `${scale},zoompan=z='1.05':d=${totalFrames}:x='iw/2-(iw/zoom/2)+sin(on*0.5)*20':y='ih/2-(ih/zoom/2)+cos(on*0.5)*15'`;
            case 'static':
            default:
                // Subtle zoom for static to add life
                return `${scale},zoompan=z='min(zoom+0.0015,1.2)':d=${totalFrames}:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`;
        }
    }

    private runFfmpeg(inputPath: string, outputPath: string, duration: number, filter: string): Promise<void> {
        return new Promise((resolve, reject) => {
            ffmpeg(inputPath)
                .loop(duration)
                .fps(30)
                .videoFilters(filter)
                .outputOptions([
                    '-c:v libx264',
                    '-tune stillimage',
                    '-pix_fmt yuv420p',
                    `-t ${duration}`,
                ])
                .on('start', (cmd) => console.log('FFmpeg command:', cmd))
                .on('error', (err) => reject(err))
                .on('end', () => resolve())
                .save(outputPath);
        });
    }
}

// =============================================================================
// Register Adapter
// =============================================================================

registerAdapter('local-ffmpeg', () => new LocalFfmpegAdapter());

// Export for direct use
export const localFfmpegAdapter = new LocalFfmpegAdapter();
