import prisma from "@/lib/infra/db";
import { mixAudioWithVideo, convertToPublicUrl } from "@/lib/video";
import path from "path";
import { resolveSFXPath } from "../audio/sfxResolver";
import { calculateSFXVolume, getTriggerTime, parseSoundDesignSpec } from "../audio/sfxUtils";
import type { SoundEffectTrigger } from "@/types/episode";
import { logger } from "@/lib/infra/logger"; // Import logger
import { getStorageVideoPath } from "@/lib/config/server";

/**
 * Mixes audio layers (Dialogue, BGM, SFX) into a raw video file.
 * Returns the URL of the mixed video.
 */
export async function mixVideoForPanel(
    episodeId: string,
    panelId: string,
    rawVideoUrl: string
): Promise<string> {
    try {
        // 1. Fetch Panel Data
        const panel = await prisma.panel.findUnique({
            where: { id: panelId },
        });

        if (!panel) {
            logger.error(`[VideoMixing] Panel ${panelId} not found`);
            return convertToPublicUrl(rawVideoUrl);
        }

        // 2. Prepare Audio Layers
        const soundDesignSpec = parseSoundDesignSpec(panel.soundDesignSpec);
        const audioLayers: { url: string; startTime?: number; volume?: number }[] = [];

        // Dialogue Layer
        if (panel.audioUrl) {
            audioLayers.push({
                url: panel.audioUrl,
                startTime: 0,
                volume: 1.0
            });
        }

        // Add BGM (still using AsyncTask for BGM as it may be Suno-generated)
        if (soundDesignSpec?.bgm?.trackId) {
            const audioTasks = await prisma.asyncTask.findMany({
                where: {
                    externalId: soundDesignSpec.bgm.trackId,
                    status: 'SUCCEEDED',
                    resultUrl: { not: null }
                },
                select: { externalId: true, resultUrl: true }
            });

            if (audioTasks.length > 0 && audioTasks[0].resultUrl) {
                const hasSpeech = !!panel.audioUrl;
                audioLayers.push({
                    url: audioTasks[0].resultUrl,
                    startTime: soundDesignSpec.bgm.entryPoint || 0,
                    volume: hasSpeech ? 0.4 : 1.0
                });
            }
        }

        // Add SFX - using new resolver (completely library-based)
        if (soundDesignSpec?.soundEffects) {
            soundDesignSpec.soundEffects.forEach((sfx: SoundEffectTrigger) => {
                const triggerTime = getTriggerTime(sfx);
                const sfxPath = resolveSFXPath(sfx.trackId, sfx.type || 'impact');

                if (!sfxPath) {
                    logger.warn(`[VideoMixing] SFX not found: type=${sfx.type || 'unknown'}, trackId=${sfx.trackId || 'none'}`);
                    return;
                }

                audioLayers.push({
                    url: sfxPath,
                    startTime: triggerTime,
                    volume: calculateSFXVolume(sfx)
                });
            });
        }

        if (audioLayers.length === 0) {
            logger.info(`[VideoMixing] No audio layers to mix, returning raw video.`);
            return convertToPublicUrl(rawVideoUrl);
        }

        // 3. Mix Audio
        const filename = `video_${panel.id}_${Date.now()}.mp4`;
        const videoStoragePath = getStorageVideoPath();
        const outputDir = path.join(videoStoragePath, 'generated', episodeId);

        const mixedVideoUrl = await mixAudioWithVideo(
            rawVideoUrl,
            audioLayers,
            filename,
            outputDir
        );

        logger.info(`[VideoMixing] Successfully mixed video: ${mixedVideoUrl}`);
        return mixedVideoUrl;

    } catch (error) {
        logger.error("[VideoMixing] Failed to mix audio:", error as Error);
        return convertToPublicUrl(rawVideoUrl); // Convert path before returning
    }
}
