
import { Panel } from "@prisma/client";
import { SoundDesignSpec } from "@/types/soundDesign";
import { BGM_LIBRARY, getBgmByMood } from "./musicLibrary";

/**
 * Automatically plans BGM for a sequence of panels based on emotion tags.
 * 
 * Strategy:
 * 1. Detect mood changes.
 * 2. If current panel has no BGM or mood changes, assign new track.
 * 3. Use 'continue' for subsequent panels with same mood.
 * 4. Use 'stop' if silence is needed (not implemented in MVP).
 */
export function autoPlanBgm(panels: Panel[]): void {
    let currentMood: string | null = null;
    let currentTrackId: string | null = null;

    for (let i = 0; i < panels.length; i++) {
        const panel = panels[i];

        // Parse existing spec or create new
        let spec: SoundDesignSpec = {};
        if (panel.soundDesignSpec) {
            try {
                spec = JSON.parse(panel.soundDesignSpec);
            } catch (e) {
                console.warn(`Failed to parse soundDesignSpec for panel ${panel.id}`, e);
            }
        }

        // Skip if BGM is already manually set (has trackId and action start)
        if (spec.bgm?.action === 'start' && spec.bgm?.trackId) {
            currentTrackId = spec.bgm.trackId;
            const track = BGM_LIBRARY.find(t => t.id === currentTrackId);
            currentMood = track?.mood || 'calm'; // Update current mood context
            continue;
        }

        // Determine target mood for this panel
        // Priority: Panel Emotion -> Scene Mood (not available here) -> 'calm'
        const targetMood = mapEmotionToMood(panel.emotion || 'neutral');

        // If mood changed, start new track
        if (targetMood !== currentMood) {
            const tracks = getBgmByMood(targetMood);
            // Simple selection: Pick first available track for this mood
            // Improvement: Randomize or cycle
            const selectedTrack = tracks.length > 0 ? tracks[0] : BGM_LIBRARY[6]; // Fallback to calm

            if (selectedTrack) {
                spec.bgm = {
                    action: 'start',
                    trackId: selectedTrack.id,
                    volume: 0.3,
                    fadeDuration: 2.0
                };
                currentTrackId = selectedTrack.id;
                currentMood = targetMood;
            }
        } else {
            // Continue previous track
            spec.bgm = {
                action: 'continue'
            };
        }

        // ------------------------------------------------------------------------
        // Simple SFX Planning (Keyword based)
        // ------------------------------------------------------------------------
        if (!spec.soundEffects) {
            spec.soundEffects = [];
        }

        const actionText = (panel.action || '').toLowerCase();

        // Boom / Explosion
        if (actionText.includes('explosion') || actionText.includes('boom') || actionText.includes('blast')) {
            spec.soundEffects.push({
                id: `sfx_${Date.now()} _boom`,
                trackId: 'impact_boom',
                startTime: 0.5,
                volume: 0.8
            });
        }
        // Hit / Punch
        else if (actionText.includes('punch') || actionText.includes('hit') || actionText.includes('fight')) {
            spec.soundEffects.push({
                id: `sfx_${Date.now()} _hit`,
                trackId: 'impact_hit',
                startTime: 0.2,
                volume: 0.7
            });
        }
        // Rain
        else if (actionText.includes('rain') || actionText.includes('storm')) {
            spec.soundEffects.push({
                id: `sfx_${Date.now()} _rain`,
                trackId: 'ambient_rain',
                startTime: 0,
                volume: 0.4
            });
        }


        // Save back to panel object (in memory, needs to be saved to DB by caller)
        panel.soundDesignSpec = JSON.stringify(spec);
    }
}

/**
 * Maps unstructured emotion text to standard BGM moods
 */
function mapEmotionToMood(emotion: string): string {
    const e = emotion.toLowerCase();

    if (e.includes('happy') || e.includes('joy') || e.includes('smile') || e.includes('laugh')) return 'happy';
    if (e.includes('sad') || e.includes('cry') || e.includes('tear') || e.includes('grief')) return 'sad';
    if (e.includes('angry') || e.includes('fight') || e.includes('battle') || e.includes('punch')) return 'action';
    if (e.includes('fear') || e.includes('scary') || e.includes('dark') || e.includes('mystery')) return 'suspense';
    if (e.includes('calm') || e.includes('peace') || e.includes('quiet') || e.includes('neutral')) return 'calm';

    return 'calm'; // Default
}
