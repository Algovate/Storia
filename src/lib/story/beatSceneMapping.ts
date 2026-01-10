import type { EnhancedScriptBeat } from '@/types/script';
import type { Scene } from '@/types/episode';
import { findTextRange, rangesOverlap } from './textHighlighting';

/**
 * Map beats to scenes based on source text overlap
 * 
 * Strategy:
 * 1. Primary: Use sourceRange overlap with scene evidenceRefs
 * 2. Fallback: Position-based heuristic (simple division)
 */
export function mapBeatsToScenes(
    beats: EnhancedScriptBeat[],
    scenes: Scene[],
    storyText: string
): Map<string, string[]> {
    const mapping = new Map<string, string[]>();

    beats.forEach(beat => {
        const matchedScenes: string[] = [];

        // Strategy 1: Use sourceRange overlap (primary)
        if (beat.sourceRange && storyText) {
            scenes.forEach(scene => {
                // Try to match using scene's evidenceRefs
                if (scene.evidenceRefs && scene.evidenceRefs.length > 0) {
                    const sceneRange = findTextRange(storyText, scene.evidenceRefs);
                    if (sceneRange && rangesOverlap(beat.sourceRange!, sceneRange)) {
                        matchedScenes.push(scene.id);
                    }
                }
            });
        }

        // Strategy 2: Fallback to position-based heuristic
        if (matchedScenes.length === 0 && beats.length > 0 && scenes.length > 0) {
            const beatIndex = beats.indexOf(beat);
            const sceneIndex = Math.floor((beatIndex / beats.length) * scenes.length);
            const fallbackScene = scenes[sceneIndex];
            if (fallbackScene) {
                matchedScenes.push(fallbackScene.id);
            }
        }

        mapping.set(beat.id, matchedScenes);
    });

    return mapping;
}

/**
 * Calculate mapping statistics for debugging
 */
export function getMappingStats(mapping: Map<string, string[]>): {
    totalBeats: number;
    beatsWithScenes: number;
    averageScenesPerBeat: number;
} {
    const totalBeats = mapping.size;
    const beatsWithScenes = Array.from(mapping.values()).filter(scenes => scenes.length > 0).length;
    const totalScenes = Array.from(mapping.values()).reduce((sum, scenes) => sum + scenes.length, 0);

    return {
        totalBeats,
        beatsWithScenes,
        averageScenesPerBeat: totalBeats > 0 ? totalScenes / totalBeats : 0,
    };
}
