import prisma from "@/lib/db";
import { mixAudioWithVideo } from "@/lib/video";
import path from "path";

/**
 * Mixes audio layers (Dialogue, BGM, SFX) into a raw video file.
 * Returns the URL of the mixed video.
 */
export async function mixVideoForPanel(
    projectId: string,
    panelId: string,
    rawVideoUrl: string
): Promise<string> {
    try {
        console.log(`[VideoMixing] Starting mix for panel ${panelId} with raw video ${rawVideoUrl}`);

        // 1. Fetch Panel Data
        const panel = await prisma.panel.findUnique({
            where: { id: panelId },
        });

        if (!panel) {
            console.error(`[VideoMixing] Panel ${panelId} not found`);
            return rawVideoUrl;
        }

        // 2. Prepare Audio Layers
        const soundDesignSpec = panel.soundDesignSpec ? JSON.parse(panel.soundDesignSpec as string) : null;
        const audioLayers: { url: string; startTime?: number; volume?: number }[] = [];
        const trackIds: string[] = [];

        // Dialogue Layer
        if (panel.audioUrl) {
            audioLayers.push({
                url: panel.audioUrl,
                startTime: 0,
                volume: 1.0
            });
        }

        // Collect BGM/SFX IDs from Spec
        if (soundDesignSpec?.bgm?.trackId) {
            trackIds.push(soundDesignSpec.bgm.trackId);
        }
        if (soundDesignSpec?.soundEffects) {
            soundDesignSpec.soundEffects.forEach((sfx: { trackId?: string }) => {
                if (sfx.trackId) trackIds.push(sfx.trackId);
            });
        }

        // Fetch Audio Assets from AsyncTasks
        if (trackIds.length > 0) {
            const audioTasks = await prisma.asyncTask.findMany({
                where: {
                    externalId: { in: trackIds },
                    status: 'SUCCEEDED',
                    resultUrl: { not: null }
                },
                select: { externalId: true, resultUrl: true }
            });
            const audioMap = new Map(audioTasks.map(t => [t.externalId, t.resultUrl!]));

            // Add BGM
            if (soundDesignSpec?.bgm?.trackId) {
                const bgmUrl = audioMap.get(soundDesignSpec.bgm.trackId);
                if (bgmUrl) {
                    const hasSpeech = !!panel.audioUrl;
                    audioLayers.push({
                        url: bgmUrl,
                        startTime: soundDesignSpec.bgm.entryPoint || 0,
                        volume: hasSpeech ? 0.4 : 1.0
                    });
                }
            }

            // Add SFX
            if (soundDesignSpec?.soundEffects) {
                soundDesignSpec.soundEffects.forEach((sfx: { trackId?: string; triggerTime?: number; intensity?: string }) => {
                    if (sfx.trackId) {
                        const sfxUrl = audioMap.get(sfx.trackId);
                        if (sfxUrl) {
                            audioLayers.push({
                                url: sfxUrl,
                                startTime: sfx.triggerTime || 0,
                                volume: sfx.intensity === 'high' ? 1.0 : 0.7
                            });
                        }
                    }
                });
            }
        }

        if (audioLayers.length === 0) {
            console.log(`[VideoMixing] No audio layers to mix, returning raw video.`);
            return rawVideoUrl;
        }

        // 3. Mix Audio
        const filename = `video_${panel.id}_${Date.now()}.mp4`;
        const outputDir = path.join("public", "video", projectId);

        const mixedVideoUrl = await mixAudioWithVideo(
            rawVideoUrl,
            audioLayers,
            filename,
            outputDir
        );

        console.log(`[VideoMixing] Successfully mixed video: ${mixedVideoUrl}`);
        return mixedVideoUrl;

    } catch (error) {
        console.error("[VideoMixing] Failed to mix audio:", error);
        return rawVideoUrl; // Fallback to raw video
    }
}
