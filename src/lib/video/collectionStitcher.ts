import path from "path";
import { downloadFile } from "@/lib/infra/utils/fileUtils";
import {
    createTempFileManager,
    getVideoDuration,
    concatVideos,
    createConcatListFile,
    mixBGMWithVideo,
} from "./videoUtils";

// ============================================================================
// Types
// ============================================================================

export interface CollectionStitchOptions {
    introVideoUrl?: string;    // 片头视频 URL
    outroVideoUrl?: string;    // 片尾视频 URL
    bgmUrl?: string;           // 统一 BGM URL
    bgmVolume?: number;        // BGM 音量 (0-1)
    fadeInDuration?: number;   // BGM 淡入时长（秒）
    fadeOutDuration?: number;  // BGM 淡出时长（秒）
    onProgress?: (progress: number) => void;
}

export interface EpisodeVideo {
    episodeId: string;
    episodeName: string;
    videoUrl: string;
    order: number;
}

export interface CollectionStitchResult {
    outputPath: string;
    totalDuration: number;
    episodeCount: number;
}

// ============================================================================
// Main Function
// ============================================================================

/**
 * Stitch multiple episode videos into a collection
 */
export async function stitchCollection(
    episodes: EpisodeVideo[],
    outputPath: string,
    options: CollectionStitchOptions = {}
): Promise<CollectionStitchResult> {
    const {
        introVideoUrl,
        outroVideoUrl,
        bgmUrl,
        bgmVolume = 0.3,
        fadeInDuration = 2,
        fadeOutDuration = 3,
        onProgress,
    } = options;

    // Sort episodes by order
    const sortedEpisodes = [...episodes].sort((a, b) => a.order - b.order);

    // Create temp file manager
    const tempManager = createTempFileManager("collection");
    const videoInputs: string[] = [];

    try {
        // Download intro if provided
        if (introVideoUrl) {
            onProgress?.(5);
            const introPath = path.join(tempManager.tempDir, "intro.mp4");
            await downloadFile(introVideoUrl, introPath);
            videoInputs.push(introPath);
            tempManager.add(introPath);
        }

        // Download episode videos
        const totalEpisodes = sortedEpisodes.length;
        for (let i = 0; i < sortedEpisodes.length; i++) {
            const episode = sortedEpisodes[i];
            const videoPath = path.join(tempManager.tempDir, `episode_${i}.mp4`);

            await downloadFile(episode.videoUrl, videoPath);
            videoInputs.push(videoPath);
            tempManager.add(videoPath);

            const downloadProgress = 10 + (i / totalEpisodes) * 40; // 10-50%
            onProgress?.(Math.round(downloadProgress));
        }

        // Download outro if provided
        if (outroVideoUrl) {
            const outroPath = path.join(tempManager.tempDir, "outro.mp4");
            await downloadFile(outroVideoUrl, outroPath);
            videoInputs.push(outroPath);
            tempManager.add(outroPath);
        }

        onProgress?.(55);

        // Download BGM if provided
        let bgmPath: string | null = null;
        if (bgmUrl) {
            bgmPath = path.join(tempManager.tempDir, "bgm.mp3");
            await downloadFile(bgmUrl, bgmPath);
            tempManager.add(bgmPath);
        }

        onProgress?.(60);

        // Create concat list file
        const listFilePath = path.join(tempManager.tempDir, "concat_list.txt");
        createConcatListFile(videoInputs, listFilePath);
        tempManager.add(listFilePath);

        // Concat videos
        const concatOutputPath = bgmPath
            ? path.join(tempManager.tempDir, "concat_output.mp4")
            : outputPath;

        await concatVideos({
            listFilePath,
            outputPath: concatOutputPath,
            copyCodec: true,
            onProgress: bgmPath ? (p) => onProgress?.(60 + p * 0.2) : (p) => onProgress?.(60 + p * 0.4),
        });

        if (bgmPath) {
            tempManager.add(concatOutputPath);
        }

        onProgress?.(85);

        // Mix BGM if provided
        if (bgmPath) {
            await mixBGMWithVideo({
                videoPath: concatOutputPath,
                bgmPath,
                outputPath,
                bgmVolume,
                fadeInDuration,
                fadeOutDuration,
                onProgress: (p) => onProgress?.(85 + p * 0.15),
            });
        }

        onProgress?.(100);

        // Get final duration
        const totalDuration = await getVideoDuration(outputPath);

        return {
            outputPath,
            totalDuration,
            episodeCount: sortedEpisodes.length,
        };
    } finally {
        tempManager.cleanup();
    }
}
