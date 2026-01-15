import { useMemo } from "react";
import type { ScriptBeat, EnhancedScriptBeat } from "@/types/script";
import type { Scene } from "@/types/episode";
import { findTextRange } from "@/lib/story/textHighlighting";
import { mapBeatsToScenes, getMappingStats } from "@/lib/story/beatSceneMapping";

interface UseEnhancedBeatsProps {
    beats: ScriptBeat[];
    scenes: Scene[];
    storyText: string;
}

export function useEnhancedBeats({ beats, scenes, storyText }: UseEnhancedBeatsProps) {
    return useMemo<EnhancedScriptBeat[]>(() => {
        if (!beats.length) return [];

        // First pass: add sourceRange to all beats
        const beatsWithRanges = beats.map((beat) => {
            const enhanced: EnhancedScriptBeat = { ...beat };

            // Try to find source range from reference if available
            if (beat.reference && storyText) {
                const range = findTextRange(storyText, beat.reference);
                if (range) {
                    enhanced.sourceRange = range;
                } else {
                    console.warn('[Beat Highlight] reference exists but findTextRange failed:', beat.reference);
                }
            } else if (beat.summary && storyText) {
                // Fallback: try to find using summary
                const range = findTextRange(storyText, beat.summary);
                if (range) {
                    enhanced.sourceRange = range;
                }
            }

            // Simple quality score (placeholder - would be calculated by AI)
            enhanced.qualityScore = {
                completeness: beat.summary ? 0.9 : 0.5,
                coherence: beat.dialogue ? 0.85 : 0.7,
                visualClarity: beat.cameraHint ? 0.9 : 0.6,
            };

            return enhanced;
        });

        // Second pass: smart Beat-Scene mapping
        const beatSceneMap = mapBeatsToScenes(beatsWithRanges, scenes, storyText);

        // Log mapping stats for debugging (commented out to reduce log noise)
        // const stats = getMappingStats(beatSceneMap);
        // console.debug('[Beat-Scene Mapping] Stats:', stats);

        return beatsWithRanges.map(beat => ({
            ...beat,
            sceneIds: beatSceneMap.get(beat.id) || [],
        }));
    }, [beats, scenes, storyText]);
}
