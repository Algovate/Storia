import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { generateVisualVideo, mixAudioWithVideo } from "@/lib/video";
import { getProjectId, handleApiError, successResponse, notFoundResponse, badRequestResponse } from "@/lib/apiUtils";
import { z } from "zod";
import path from "path";

const generateVideoSchema = z.object({
    panelId: z.string(),
});

// POST /api/projects/[id]/video/generate
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const projectId = await getProjectId(params);
        const body = await request.json();
        const { panelId } = generateVideoSchema.parse(body);

        // Fetch panel with video config
        const panel = await prisma.panel.findUnique({
            where: { id: panelId },
        });

        if (!panel) {
            return notFoundResponse("Panel");
        }

        const imageUrl = panel.imageUrl;
        if (!imageUrl) {
            return badRequestResponse("Panel has no image generated");
        }

        // Parse sound design spec for audio layering
        const soundDesignSpec = panel.soundDesignSpec ? JSON.parse(panel.soundDesignSpec as string) : null;

        const audioLayers: { url: string; startTime?: number; volume?: number }[] = [];
        const trackIds: string[] = [];

        // 1. Add Dialogue/Narration Layer (Base Layer)
        if (panel.audioUrl) {
            audioLayers.push({
                url: panel.audioUrl,
                startTime: 0,
                volume: 1.0
            });
        }

        // 2. Collect BGM and SFX track IDs to fetch
        if (soundDesignSpec?.bgm?.trackId) {
            trackIds.push(soundDesignSpec.bgm.trackId);
        }
        if (soundDesignSpec?.soundEffects) {
            soundDesignSpec.soundEffects.forEach((sfx: { trackId?: string; triggerTime?: number; intensity?: string }) => {
                if (sfx.trackId) {
                    trackIds.push(sfx.trackId);
                }
            });
        }

        // 3. Fetch completed AsyncTasks for these tracks
        // We match externalId (Suno ID) to the trackId
        const audioTasks = await prisma.asyncTask.findMany({
            where: {
                externalId: { in: trackIds },
                status: 'SUCCEEDED',
                resultUrl: { not: null }
            },
            select: {
                externalId: true,
                resultUrl: true
            }
        });

        // Map externalId to resultUrl for easy lookup
        const audioMap = new Map(audioTasks.map(t => [t.externalId, t.resultUrl!]));

        // 4. Add BGM Layer
        if (soundDesignSpec?.bgm?.trackId) {
            const bgmUrl = audioMap.get(soundDesignSpec.bgm.trackId);
            if (bgmUrl) {
                // Determine volume (lower if narration exists)
                // Default reduction is 0.3 (so 0.7 volume), but let's be safe with 0.5 if narration/dialogue exists
                const hasSpeech = !!panel.audioUrl;
                let volume = 1.0;

                if (hasSpeech) {
                    volume = 0.4; // Validated good balance for BGM under speech
                }

                audioLayers.push({
                    url: bgmUrl,
                    startTime: soundDesignSpec.bgm.entryPoint || 0,
                    volume
                });
            }
        }

        // 5. Add SFX Layers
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

        // Get video config
        const duration = panel.videoDuration || 5;
        const filename = `video_${panelId}_${Date.now()}.mp4`;
        const visualFilename = `visual_${panelId}_${Date.now()}.mp4`; // Name for silent video
        const outputDir = path.join("public", "video", projectId);

        // Step 1: obtain Visual Video (Raw AI)
        // If we already have a generated AI video (and config hasn't changed), we could reuse it.
        // For now, since user manually triggered "Generate", let's assume raw video might need regeneration 
        // OR we can check if it exists. But usually "Generate" means "Re-generate". 
        // However, if we want to support "mixing only" later, we'd need a separate flag.
        // For now, let's always regenerate visual video to ensure freshness (e.g. if image changed).
        // Optimization: In the future, check if image/duration changed.

        const aiVideoUrl = await generateVisualVideo({
            imageUrl,
            duration,
            outputFilename: visualFilename,
            outputDir
        });

        // Step 2: Mix Audio
        const videoUrl = await mixAudioWithVideo(
            aiVideoUrl,
            audioLayers,
            filename,
            outputDir
        );

        // Update Panel with BOTH video URLs
        await prisma.panel.update({
            where: { id: panelId },
            data: {
                videoUrl,
                aiVideoUrl
            }
        });

        return successResponse({
            videoUrl,
            message: "Video generated successfully"
        });

    } catch (error) {
        return handleApiError(error, "generate video");
    }
}
