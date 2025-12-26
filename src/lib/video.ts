import ffmpeg from 'fluent-ffmpeg';
import ffmpegInstaller from '@ffmpeg-installer/ffmpeg';
import path from 'path';
import fs from 'fs';

// Set ffmpeg path
ffmpeg.setFfmpegPath(ffmpegInstaller.path);

interface VideoGenerationOptions {
    imageUrl: string; // Absolute path or public URL (needs resolution)
    audioUrl?: string; // Absolute path
    duration?: number; // Duration in seconds (default 5s)
    outputFilename: string;
    outputDir: string;
}

/**
 * Resolves a public URL or relative path to an absolute filesystem path.
 */
function resolvePath(inputPath: string): string {
    if (inputPath.startsWith('/')) {
        // Assume relative to public dir if it starts with / and not present on root
        // But for absolute paths, we need to be careful.
        // If it starts with / and exists, use it.
        if (fs.existsSync(inputPath)) {
            return inputPath;
        }
        return path.join(process.cwd(), 'public', inputPath);
    }
    return inputPath;
}

export async function generatePanelVideo(options: VideoGenerationOptions): Promise<string> {
    const { imageUrl, audioUrl, duration = 5, outputFilename, outputDir } = options;

    const absoluteImagePath = resolvePath(imageUrl);
    const absoluteItemsDir = path.join(process.cwd(), outputDir);
    const absoluteOutputPath = path.join(absoluteItemsDir, outputFilename);

    if (!fs.existsSync(absoluteItemsDir)) {
        fs.mkdirSync(absoluteItemsDir, { recursive: true });
    }

    if (!fs.existsSync(absoluteImagePath)) {
        throw new Error(`Image file not found: ${absoluteImagePath}`);
    }

    // Determine audio path if exists
    let absoluteAudioPath: string | null = null;
    if (audioUrl) {
        absoluteAudioPath = resolvePath(audioUrl);
        if (!fs.existsSync(absoluteAudioPath)) {
            console.warn(`Audio file not found: ${absoluteAudioPath}, generating silent video`);
            absoluteAudioPath = null;
        } else {
            // Verify the audio file is not empty
            const stats = fs.statSync(absoluteAudioPath);
            if (stats.size === 0) {
                console.warn(`Audio file is empty: ${absoluteAudioPath}, generating silent video`);
                absoluteAudioPath = null;
            }
        }
    }

    return new Promise((resolve, reject) => {
        let command = ffmpeg(absoluteImagePath)
            .loop(duration)
            .fps(30);

        // Add audio input BEFORE setting output options
        if (absoluteAudioPath) {
            command = command.input(absoluteAudioPath);
        }

        // Simple zoom effect: Start at 1.0, zoom to 1.1 over duration
        // This is a basic "Ken Burns" effect
        command = command.videoFilters(`scale=1280:720,zoompan=z='min(zoom+0.0015,1.5)':d=700:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`);

        // Set output options based on whether we have audio
        if (absoluteAudioPath) {
            command = command.outputOptions([
                '-c:v libx264',
                '-tune stillimage',
                '-c:a aac',
                '-b:a 192k',
                '-pix_fmt yuv420p',
                '-shortest'
            ]);
        } else {
            // No audio input - don't set audio codec
            command = command.outputOptions([
                '-c:v libx264',
                '-tune stillimage',
                '-pix_fmt yuv420p',
                `-t ${duration}`
            ]);
        }

        command
            .on('start', (cmdLine) => {
                console.log('Spawned Ffmpeg with command: ' + cmdLine);
            })
            .on('error', (err) => {
                console.error('An error occurred: ' + err.message);
                reject(err);
            })
            .on('end', () => {
                console.log('Processing finished !');
                const publicUrl = `/${path.relative(path.join(process.cwd(), 'public'), absoluteOutputPath)}`;
                resolve(publicUrl);
            })
            .save(absoluteOutputPath);
    });
}
