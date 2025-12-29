import ffmpeg from 'fluent-ffmpeg';
import ffmpegInstaller from '@ffmpeg-installer/ffmpeg';
import path from 'path';
import fs from 'fs';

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

/**
 * Validates an audio file existence and non-emptiness
 */
function getValidAudioPath(url: string): string | null {
    const absolutePath = resolvePath(url);
    if (!fs.existsSync(absolutePath)) {
        console.warn(`Audio file not found: ${absolutePath}`);
        return null;
    }
    const stats = fs.statSync(absolutePath);
    if (stats.size === 0) {
        console.warn(`Audio file is empty: ${absolutePath}`);
        return null;
    }
    return absolutePath;
}

/**
 * Generates the pure visual video (Motion Comic) from an image.
 * This is the "Raw AI Video" (Silent).
 */
export async function generateVisualVideo(options: VideoGenerationOptions): Promise<string> {
    const { imageUrl, duration = 5, outputFilename, outputDir } = options;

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
                console.log('Spawned Ffmpeg (Visual) with command: ' + cmdLine);
            })
            .on('error', (err) => {
                console.error('Visual Generation Error: ' + err.message);
                reject(err);
            })
            .on('end', () => {
                console.log('Visual Processing finished!');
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
        console.warn("No valid audio layers found, returning original video.");
        return videoUrl;
    }

    return new Promise((resolve, reject) => {
        let command = ffmpeg(absoluteVideoPath);

        // Add audio inputs
        validLayers.forEach(layer => {
            command = command.input(layer.absolutePath);
        });

        // Construct complex filter
        const filterComplex: string[] = [];

        // Audio mixing logic
        const mixInputs: string[] = [];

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
        if (mixInputs.length > 1) {
            // duration=longest ensures we include all audio (e.g. BGM).
            // We'll rely on -shortest to trim the END of the video.
            filterComplex.push(`${mixInputs.join('')}amix=inputs=${mixInputs.length}:duration=longest[a_mixed]`);
        } else {
            filterComplex.push(`${mixInputs[0]}anull[a_mixed]`);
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
                console.log('Spawned Ffmpeg (Mixing) with command: ' + cmdLine);
            })
            .on('error', (err) => {
                console.error('Mixing Error: ' + err.message);
                reject(err);
            })
            .on('end', () => {
                console.log('Mixing finished!');
                const publicUrl = `/${path.relative(path.join(process.cwd(), 'public'), absoluteOutputPath)}`;
                resolve(publicUrl);
            })
            .save(absoluteOutputPath);
    });
}
