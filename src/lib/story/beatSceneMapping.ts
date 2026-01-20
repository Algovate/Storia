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
                if (scene.evidenceRefs) {
                    // Parse evidenceRefs - it can be a JSON string or already parsed
                    let evidenceRefsArray: Array<{ id: string; content: string } | string> = [];
                    
                    if (typeof scene.evidenceRefs === 'string') {
                        try {
                            const parsed = JSON.parse(scene.evidenceRefs);
                            evidenceRefsArray = Array.isArray(parsed) ? parsed : [];
                        } catch {
                            // If parsing fails, treat as plain string
                            evidenceRefsArray = [scene.evidenceRefs];
                        }
                    } else if (Array.isArray(scene.evidenceRefs)) {
                        evidenceRefsArray = scene.evidenceRefs;
                    }
                    
                    // Try to find a match using each evidence reference
                    for (const ref of evidenceRefsArray) {
                        let refContent: string;
                        
                        if (typeof ref === 'object' && ref !== null && 'content' in ref) {
                            refContent = String(ref.content);
                        } else {
                            refContent = String(ref);
                        }
                        
                        if (refContent.trim()) {
                            const sceneRange = findTextRange(storyText, refContent);
                            if (sceneRange && rangesOverlap(beat.sourceRange!, sceneRange)) {
                                matchedScenes.push(scene.id);
                                break; // Found a match, no need to check other refs
                            }
                        }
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

/**
 * Extract beat ID from evidence reference content
 */
function extractBeatId(content: string): string | null {
    // Look for patterns like "E-beat-01", "beat-01", "beat-1"
    const beatIdPattern = /(?:E-)?beat[-_]?(\d+)/i;
    const match = content.match(beatIdPattern);
    if (match) {
        const num = match[1];
        return `beat-${num.padStart(2, '0')}`;
    }
    return null;
}

/**
 * Validation result for beat-panel mapping
 */
export interface BeatPanelValidationResult {
    isValid: boolean;
    issues: string[];
}

/**
 * Validate that beats are properly mapped to panels via evidenceRefs
 */
export function validateBeatPanelMapping(
    beats: EnhancedScriptBeat[],
    scenes: Scene[],
    storyText: string
): BeatPanelValidationResult {
    const issues: string[] = [];
    
    // Collect all beat IDs referenced in panel evidenceRefs
    const usedBeatIds = new Set<string>();
    scenes.forEach(scene => {
        // Check scene-level evidenceRefs
        if (scene.evidenceRefs && Array.isArray(scene.evidenceRefs)) {
            scene.evidenceRefs.forEach(ref => {
                if (typeof ref === 'object' && ref !== null) {
                    // Check id field first (e.g., "E-beat-01" or "beat-01")
                    if ('id' in ref) {
                        const id = String((ref as { id: string }).id);
                        const beatIdFromId = extractBeatId(id);
                        if (beatIdFromId) {
                            usedBeatIds.add(beatIdFromId);
                        }
                    }
                    // Also check content field (e.g., content contains "beat-01")
                    if ('content' in ref) {
                        const content = String((ref as { content: string }).content);
                        const beatId = extractBeatId(content);
                        if (beatId) {
                            usedBeatIds.add(beatId);
                        }
                    }
                } else if (typeof ref === 'string') {
                    const beatId = extractBeatId(ref);
                    if (beatId) {
                        usedBeatIds.add(beatId);
                    }
                }
            });
        }
        
        // Check panel-level evidenceRefs
        if (scene.panels && Array.isArray(scene.panels)) {
            scene.panels.forEach(panel => {
                if (panel.evidenceRefs && Array.isArray(panel.evidenceRefs)) {
                    panel.evidenceRefs.forEach(ref => {
                        if (typeof ref === 'object' && ref !== null) {
                            // Check id field first (e.g., "E-beat-01" or "beat-01")
                            if ('id' in ref) {
                                const id = String((ref as { id: string }).id);
                                const beatIdFromId = extractBeatId(id);
                                if (beatIdFromId) {
                                    usedBeatIds.add(beatIdFromId);
                                }
                            }
                            // Also check content field (e.g., content contains "beat-01")
                            if ('content' in ref) {
                                const content = String((ref as { content: string }).content);
                                const beatId = extractBeatId(content);
                                if (beatId) {
                                    usedBeatIds.add(beatId);
                                }
                            }
                        } else if (typeof ref === 'string') {
                            const beatId = extractBeatId(ref);
                            if (beatId) {
                                usedBeatIds.add(beatId);
                            }
                        }
                    });
                }
            });
        }
    });
    
    // Check for unused beats
    const unusedBeats = beats.filter(b => !usedBeatIds.has(b.id));
    if (unusedBeats.length > 0) {
        // Add diagnostic information for each unused beat
        const unusedBeatDetails = unusedBeats.map(beat => {
            // Check if beat has reference field
            const hasReference = beat.reference && beat.reference.trim().length > 0;
            // Check if beat has sourceRange
            const hasSourceRange = beat.sourceRange !== null && beat.sourceRange !== undefined;
            
            let reason = "";
            if (!hasReference && !hasSourceRange) {
                reason = "（beat 缺少 reference 和 sourceRange，无法匹配场景）";
            } else if (!hasReference) {
                reason = "（beat 缺少 reference 字段）";
            } else if (!hasSourceRange) {
                reason = "（beat 缺少 sourceRange，无法进行文本范围匹配）";
            } else {
                reason = "（可能未被分配给任何场景，或 AI 未在 evidenceRefs 中包含）";
            }
            
            return `${beat.id}${reason}`;
        });
        
        issues.push(`${unusedBeats.length} 个 beats 未被分镜引用：${unusedBeatDetails.join('; ')}`);
    }
    
    // Check scenes without beat references (except first scene)
    scenes.forEach((scene, idx) => {
        if (idx === 0) return; // First scene may not need beat reference
        
        let hasBeatReference = false;
        
        // Check scene-level evidenceRefs
        if (scene.evidenceRefs && Array.isArray(scene.evidenceRefs)) {
            hasBeatReference = scene.evidenceRefs.some(ref => {
                if (typeof ref === 'object' && ref !== null) {
                    // Check id field
                    if ('id' in ref && extractBeatId(String((ref as { id: string }).id))) {
                        return true;
                    }
                    // Check content field
                    if ('content' in ref && extractBeatId(String((ref as { content: string }).content))) {
                        return true;
                    }
                } else {
                    return extractBeatId(String(ref)) !== null;
                }
                return false;
            });
        }
        
        // Check panel-level evidenceRefs
        if (!hasBeatReference && scene.panels && Array.isArray(scene.panels)) {
            hasBeatReference = scene.panels.some(panel => {
                if (!panel.evidenceRefs || !Array.isArray(panel.evidenceRefs)) return false;
                return panel.evidenceRefs.some(ref => {
                    if (typeof ref === 'object' && ref !== null) {
                        // Check id field
                        if ('id' in ref && extractBeatId(String((ref as { id: string }).id))) {
                            return true;
                        }
                        // Check content field
                        if ('content' in ref && extractBeatId(String((ref as { content: string }).content))) {
                            return true;
                        }
                    } else {
                        return extractBeatId(String(ref)) !== null;
                    }
                    return false;
                });
            });
        }
        
        if (!hasBeatReference && scene.name) {
            issues.push(`场景 "${scene.name}" 缺少 beat 引用`);
        }
    });
    
    return {
        isValid: issues.length === 0,
        issues
    };
}
