import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { generateSpeech } from "@/lib/audio/generation";
import { parseSoundDesignSpec, serializeSoundDesignSpec } from "@/lib/audio/soundDesign";
import { ensureSpeechTracks } from "@/lib/audio/provisioning";
import { z } from "zod";
import type { SpeechTrack } from "@/types/episode";

const requestSchema = z.object({
    panelId: z.string(),
    trackIds: z.array(z.string()).optional(), // Optional: only generate specific tracks
    forceRegenerate: z.boolean().default(false),
});

// Helper: Parse characters with proper type conversion
function parseCharactersWithVoiceConfig(characters: any[]) {
    return characters.map(c => ({
        ...c,
        voiceConfig: typeof c.voiceConfig === 'string'
            ? JSON.parse(c.voiceConfig)
            : c.voiceConfig
    }));
}

// Helper: Filter tracks that need generation based on criteria
function filterTracksNeedingGeneration(
    tracks: SpeechTrack[],
    trackIds?: string[],
    forceRegenerate?: boolean
): SpeechTrack[] {
    return tracks.filter(t => {
        // If specific track IDs provided, track must be in that list
        if (trackIds && trackIds.length > 0) {
            if (!trackIds.includes(t.id)) return false;
            if (forceRegenerate) return true;
            return t.status === 'pending' || t.status === 'failed' || t.status === 'generating' || !t.audioUrl;
        }

        // No specific IDs - check forceRegenerate or needs generation
        if (forceRegenerate) return true;
        return t.status === 'pending' || t.status === 'failed' || t.status === 'generating' || !t.audioUrl;
    });
}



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

        // Ensure speech tracks exist (auto-generate if missing)
        // We must parse characters first because ensureSpeechTracks expects Domain Character objects (with parsed voiceConfig)
        const provisioningCharacters = parseCharactersWithVoiceConfig(panel.episode?.characters || []);

        const panelForProvisioning = {
            ...panel,
            episode: panel.episode ? {
                ...panel.episode,
                characters: provisioningCharacters
            } : null
        };

        const { spec, created } = await ensureSpeechTracks(panelForProvisioning, panelId);

        if (!spec) {
            return NextResponse.json({
                error: "No speech content found to generate",
                message: "Panel has no dialogue or narration"
            }, { status: 400 });
        }

        // Filter tracks that need generation
        const originalTracks = spec.speechTracks!;
        const targets = filterTracksNeedingGeneration(originalTracks, trackIds, forceRegenerate);

        if (targets.length === 0) {
            return NextResponse.json({
                success: true,
                tracks: originalTracks,
                message: "No tracks needed generation"
            });
        }

        // Generate audio for each target track
        const parsedCharacters = parseCharactersWithVoiceConfig(panel.episode?.characters || []);

        const results = await Promise.all(targets.map(async (track) => {
            try {
                const outputDir = `public/audio/${panel.id.substring(0, 8)}`;
                const outputFilename = `track_${track.id}_${Date.now()}.mp3`;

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
