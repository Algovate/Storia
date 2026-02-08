import type { AudioDirectorPlan, SpeechTrack } from "@/types/audioDirectorPlan";
import type { Panel } from "@/types/episode";

/**
 * Merges the global AudioDirectorPlan speech tracks with local panel updates.
 * This ensures that when a user generates audio for a specific panel (updating its soundDesignSpec),
 * the changes (audioUrl, duration, status) are reflected in the global plan view immediately.
 * 
 * @param plan The global Audio Director Plan
 * @param panels List of panels to check for updates
 * @returns A new list of SpeechTrack objects with merged data
 */
export function mergePlanWithPanelUpdates(
    plan: AudioDirectorPlan | null | undefined,
    panels: Panel[]
): SpeechTrack[] {
    if (!plan || !plan.speechTracks) return [];

    return plan.speechTracks.map(track => {
        // Find the panel this track belongs to
        const panel = panels.find(p => p.id === track.startPanelId);

        if (panel && panel.soundDesignSpec) {
            // Try to find updated track info in the panel's spec
            // Note: handling both object and string spec for safety
            let spec: any = panel.soundDesignSpec;
            if (typeof spec === 'string') {
                try { spec = JSON.parse(spec); } catch { /* ignore */ }
            }

            if (spec && spec.speechTracks) {
                const updatedTrack = spec.speechTracks.find((t: any) => t.id === track.id);
                if (updatedTrack) {
                    // Merge logic: use updated values if present, fall back to plan values
                    // Map status 'success' if audioUrl exists
                    const newStatus = (updatedTrack.audioUrl ? 'success' : (updatedTrack.status || track.status));
                    return {
                        ...track,
                        audioUrl: updatedTrack.audioUrl || track.audioUrl,
                        duration: updatedTrack.duration || track.duration,
                        status: newStatus as SpeechTrack['status']
                    };
                }
            }
        }
        return track;
    });
}
