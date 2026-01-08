import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { generateSpeech } from "@/lib/audio/generation";
import { parseSoundDesignSpec, serializeSoundDesignSpec } from "@/lib/audio/soundDesign";
import { z } from "zod";
import type { SpeechTrack } from "@/types/episode";

const requestSchema = z.object({
    panelId: z.string(),
    trackIds: z.array(z.string()).optional(), // Optional: only generate specific tracks
    forceRegenerate: z.boolean().default(false),
});

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const resolvedParams = await params;
        const episodeId = resolvedParams.id;
        const body = await request.json();
        const { panelId, trackIds, forceRegenerate } = requestSchema.parse(body);

        // Fetch panel
        const panel = await prisma.panel.findUnique({
            where: { id: panelId },
            include: {
                scene: true,
                episode: {
                    include: {
                        characters: true
                    }
                }
            }
        });

        if (!panel || panel.episodeId !== episodeId) {
            return NextResponse.json({ error: "Panel not found" }, { status: 404 });
        }

        const spec = parseSoundDesignSpec(panel.soundDesignSpec);
        if (!spec || !spec.speechTracks || spec.speechTracks.length === 0) {
            return NextResponse.json({ error: "No speech tracks found to generate" }, { status: 400 });
        }

        const originalTracks = spec.speechTracks;
        // Determine targets:
        // - If trackIds provided: only process those tracks (but still respect forceRegenerate within them)
        // - If forceRegenerate: process all matching tracks regardless of status
        // - Otherwise: only process tracks that need generation
        const targets = originalTracks.filter(t => {
            // If specific track IDs are provided, track must be in that list
            if (trackIds && trackIds.length > 0) {
                if (!trackIds.includes(t.id)) {
                    return false;
                }
                // Track is in the list - respect forceRegenerate if set
                if (forceRegenerate) {
                    return true;
                }
                // Otherwise, only include if it needs generation
                const needsGen = t.status === 'pending' || t.status === 'failed' || t.status === 'generating' || !t.audioUrl;
                return needsGen;
            }
            // No specific IDs provided - check forceRegenerate or needsGen
            if (forceRegenerate) {
                return true;
            }
            // If no specific IDs, generate tracks that lack audio or are explicitly pending
            // Also re-generate 'generating' ones if they got stuck
            const needsGen = t.status === 'pending' || t.status === 'failed' || t.status === 'generating' || !t.audioUrl;
            return needsGen;
        });

        if (targets.length === 0) {
            return NextResponse.json({ success: true, tracks: originalTracks, message: "No tracks needed generation" });
        }

        // Process sequentially to be safe with APIs
        const results = await Promise.all(targets.map(async (track) => {
            try {
                const outputDir = `public/audio/${panel.id.substring(0, 8)}`;
                const outputFilename = `track_${track.id}_${Date.now()}.mp3`;

                // Prepare characters with parsed voiceConfig
                const parsedCharacters = panel.episode?.characters.map(c => ({
                    ...c,
                    voiceConfig: typeof c.voiceConfig === 'string'
                        ? JSON.parse(c.voiceConfig)
                        : c.voiceConfig
                })) as any[]; // Cast to any because Prisma types vs App types mismatch is annoying here, but structure is correct

                // Uses existing generateSpeech which handles Volcengine/Gemini choice internally
                const audioUrl = await generateSpeech(
                    track.text,
                    track.voiceConfig,
                    outputFilename,
                    outputDir,
                    track.emotion,
                    undefined, // multiSpeakerConfig
                    parsedCharacters,
                    undefined, // specific character
                    panel.scene?.mood,
                    track.type === 'narration'
                );

                return {
                    id: track.id,
                    success: true,
                    audioUrl,
                };
            } catch (err) {
                console.error(`Failed to generate track ${track.id}:`, err);
                return { id: track.id, success: false, error: err };
            }
        }));

        // Merge results back
        const updatedTracks = originalTracks.map(t => {
            const result = results.find(r => r.id === t.id);
            if (result) {
                if (result.success && result.audioUrl) {
                    return {
                        ...t,
                        audioUrl: result.audioUrl,
                        status: 'success' as const,
                    };
                } else {
                    return { ...t, status: 'failed' as const };
                }
            }
            return t;
        });

        // Save
        const updatedSpec = { ...spec, speechTracks: updatedTracks };
        await prisma.panel.update({
            where: { id: panelId },
            data: {
                soundDesignSpec: serializeSoundDesignSpec(updatedSpec)
            }
        });

        return NextResponse.json({
            success: true,
            tracks: updatedTracks
        });

    } catch (error) {
        console.error("[Audio Generation] Error:", error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : "Failed to generate audio" },
            { status: 500 }
        );
    }
}
