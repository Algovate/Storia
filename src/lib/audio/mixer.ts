import ffmpeg from 'fluent-ffmpeg';
import ffmpegInstaller from '@ffmpeg-installer/ffmpeg';
import path from 'path';
import fs from 'fs';

// Set ffmpeg path
ffmpeg.setFfmpegPath(ffmpegInstaller.path);

export interface AudioLayer {
    filePath: string;
    startTime: number; // Seconds
}

/**
 * Mix multiple audio files into a single master track
 * @param layers List of audio files with their start times
 * @param outputFilename Name of the output file
 * @param outputDir Directory for output
 * @param totalDuration Optional explicit duration (otherwise auto-calculated)
 */
export async function mixAudioTracks(
    layers: AudioLayer[],
    outputFilename: string,
    outputDir: string,
    totalDuration?: number
): Promise<string> {
    const outputDirAbsolute = path.join(process.cwd(), outputDir);
    const fullPath = path.join(outputDirAbsolute, outputFilename);
    const publicUrl = `/${path.relative(path.join(process.cwd(), 'public'), fullPath)}`;

    // Create directory if not exists
    if (!fs.existsSync(outputDirAbsolute)) {
        fs.mkdirSync(outputDirAbsolute, { recursive: true });
    }

    return new Promise((resolve, reject) => {
        const command = ffmpeg();

        // Add all inputs
        layers.forEach(layer => {
            command.input(layer.filePath);
        });

        // Construct complex filter graph
        // Format: [0:a]adelay=1000|1000[a0]; ... [a0][a1]amix=inputs=2[out]
        const filterParts: string[] = [];
        const mixInputs: string[] = [];

        layers.forEach((layer, index) => {
            const delayMs = Math.round(layer.startTime * 1000);
            // adelay takes milliseconds. "1000|1000" means delay left and right channels
            // For mono inputs it might just act on the single channel, but safe to specify pair or usually just one number is fine for auto-channel
            // Update: adelay=1000 usually delays all channels.
            const delayStr = `${delayMs}`;

            filterParts.push(`[${index}:a]adelay=${delayStr}|${delayStr}[delayed${index}]`);
            mixInputs.push(`[delayed${index}]`);
        });

        // Amix inputs
        // dropout_transition=0: No fade out when an input ends (maintains volume of others)
        // normalize=0: Don't auto-normalize (can reduce volume unexpectedly when overlap ends)
        const amixFilter = `${mixInputs.join('')}amix=inputs=${layers.length}:dropout_transition=0:normalize=0[mixed]`;
        filterParts.push(amixFilter);

        // Loudness Normalization (EBU R128 standard)
        // I=-16: Integrated loudness target (broadcast standard is -23, podcasts often -16)
        // TP=-1.5: True peak limit
        // LRA=11: Loudness range target
        filterParts.push(`[mixed]loudnorm=I=-16:TP=-1.5:LRA=11[out]`);

        command.complexFilter(filterParts, 'out');

        command
            .audioCodec('libmp3lame')
            .format('mp3')
            .save(fullPath)
            .on('end', () => {
                resolve(publicUrl);
            })
            .on('error', (err) => {
                console.error('Audio Mixing Error:', err);
                reject(err);
            });
    });
}
