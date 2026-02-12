
import prisma from "@/lib/infra/db";
import { generateSpeech } from "@/lib/audio/generation";
import { parseSoundDesignSpec, serializeSoundDesignSpec } from "@/lib/audio/soundDesign";
import { ensureSpeechTracks } from "@/lib/audio/provisioning";
import { transformCharacters } from "@/lib/characters/utils";
import { SpeechTrack } from "@/types/episode";

export interface GeneratePanelAudioOptions {
    panelId: string;
    episodeId: string;
    trackIds?: string[]; // Optional: only generate specific tracks
    forceRegenerate?: boolean;
}

export interface GeneratePanelAudioResult {
    success: boolean;
    tracks?: SpeechTrack[];
    error?: string;
    message?: string;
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

export async function generatePanelAudio(options: GeneratePanelAudioOptions): Promise<GeneratePanelAudioResult> {
    const { panelId, episodeId, trackIds, forceRegenerate } = options;

    try {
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
            return { success: false, error: "Panel not found" };
        }

        // Ensure speech tracks exist (auto-generate if missing)
        // We must parse characters first because ensureSpeechTracks expects Domain Character objects (with parsed voiceConfig)
        const provisioningCharacters = transformCharacters((panel.episode?.characters || []) as any[]);

        const panelForProvisioning = {
            ...panel,
            episode: panel.episode ? {
                ...panel.episode,
                characters: provisioningCharacters
            } : null
        };

        const { spec, created } = await ensureSpeechTracks(panelForProvisioning, panelId);

        if (!spec) {
            return {
                success: false,
                error: "No speech content found to generate",
                message: "Panel has no dialogue or narration"
            };
        }

        // Filter tracks that need generation
        const originalTracks = spec.speechTracks!;
        const targets = filterTracksNeedingGeneration(originalTracks, trackIds, forceRegenerate);

        if (targets.length === 0) {
            return {
                success: true,
                tracks: originalTracks,
                message: "No tracks needed generation"
            };
        }

        // Generate audio for each target track
        const parsedCharacters = provisioningCharacters; // Re-use the already transformed characters

        const results = await Promise.all(targets.map(async (track) => {
            try {
                const { getStorageAudioPath } = await import("@/lib/config/server");
                const audioStoragePath = getStorageAudioPath();
                const outputDir = `${audioStoragePath}/${panel.id.substring(0, 8)}`;
                const outputFilename = `track_${track.id}_${Date.now()}.mp3`;

                // Uses existing generateSpeech which handles Volcengine/Gemini choice internally
                const result = await generateSpeech(
                    track.text,
                    track.voiceConfig || { voiceId: "default" }, // Fallback if missing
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
                    audioUrl: result,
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

        return {
            success: true,
            tracks: updatedTracks
        };

    } catch (error) {
        console.error("[Audio Generation Service] Error:", error);
        return {
            success: false,
            error: error instanceof Error ? error.message : "Failed to generate audio"
        };
    }
}
