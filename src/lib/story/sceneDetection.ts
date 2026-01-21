import type { Scene } from "@/types/episode";

/**
 * Represents a detected scene boundary in the story text
 */
export interface SceneBoundary {
    sceneId: string;
    sceneOrder: number;
    startIndex: number;  // Character index in storyText
    endIndex: number;    // Character index in storyText
    line: number;        // Line number (0-indexed)
    isValid: boolean;    // Whether the boundary is still valid (matches scene description)
    matchConfidence: 'exact' | 'fuzzy' | 'none'; // Match confidence level
}

/**
 * Normalize text for fuzzy matching by removing whitespace and punctuation
 */
function normalizeForMatch(text: string): string {
    return text
        .replace(/\s+/g, '')
        .replace(/[，,。.?!！？:：""'']/g, '')
        .toLowerCase();
}

/**
 * Find fuzzy match of scene description in text
 * Returns the start index if found, -1 otherwise
 */
function findFuzzyMatch(text: string, searchText: string): { index: number; confidence: 'exact' | 'fuzzy' } | null {
    const normalizedSearch = normalizeForMatch(searchText);
    if (normalizedSearch.length < 5) return null; // Too short for reliable matching

    // Try exact match first
    const exactIndex = text.indexOf(searchText.trim());
    if (exactIndex !== -1) {
        return { index: exactIndex, confidence: 'exact' };
    }

    // Try normalized match
    const normalizedText = normalizeForMatch(text);
    const normalizedIndex = normalizedText.indexOf(normalizedSearch);
    if (normalizedIndex !== -1) {
        // Map back to original text position (approximate)
        let originalIndex = 0;
        let normalizedPos = 0;
        for (let i = 0; i < text.length && normalizedPos < normalizedIndex; i++) {
            const char = text[i];
            if (!/\s/.test(char) && !/[，,。.?!！？:：""'']/.test(char)) {
                normalizedPos++;
            }
            originalIndex = i;
        }
        return { index: originalIndex, confidence: 'fuzzy' };
    }

    return null;
}

/**
 * Detect scene boundaries in the story text based on parsed scenes
 * 
 * Algorithm:
 * 1. For each scene, find its description in the storyText using exact or fuzzy matching
 * 2. Calculate the line number based on character index
 * 3. Validate boundaries and mark invalid ones
 * 4. Return sorted boundaries with validity information
 * 
 * Improvements:
 * - Supports fuzzy matching for better resilience to text edits
 * - Validates boundaries and marks invalid ones
 * - Provides match confidence levels
 */
export function detectSceneBoundaries(
    storyText: string,
    scenes: Scene[]
): SceneBoundary[] {
    if (!storyText || !scenes || scenes.length === 0) {
        return [];
    }

    const boundaries: SceneBoundary[] = [];

    scenes.forEach((scene) => {
        const searchText = scene.description.trim();
        if (!searchText) return;

        // Try to find the scene description using improved matching
        const match = findFuzzyMatch(storyText, searchText);

        if (match) {
            const startIndex = match.index;
            const endIndex = startIndex + searchText.length;
            const lineNumber = getLineNumber(storyText, startIndex);

            // Validate: check if the text at this position still matches
            const actualText = storyText.slice(startIndex, Math.min(startIndex + searchText.length + 50, storyText.length)).trim();
            const isValid = match.confidence === 'exact' || 
                actualText.includes(searchText.substring(0, Math.min(20, searchText.length)));

            boundaries.push({
                sceneId: scene.id,
                sceneOrder: scene.order,
                startIndex,
                endIndex,
                line: lineNumber,
                isValid,
                matchConfidence: match.confidence,
            });
        } else {
            // Scene not found - mark as invalid boundary
            boundaries.push({
                sceneId: scene.id,
                sceneOrder: scene.order,
                startIndex: -1,
                endIndex: -1,
                line: -1,
                isValid: false,
                matchConfidence: 'none',
            });
        }
    });

    // Sort by appearance order in text (invalid boundaries go to end)
    return boundaries.sort((a, b) => {
        if (a.startIndex === -1 && b.startIndex === -1) return a.sceneOrder - b.sceneOrder;
        if (a.startIndex === -1) return 1;
        if (b.startIndex === -1) return -1;
        return a.startIndex - b.startIndex;
    });
}

/**
 * Calculate line number (0-indexed) for a given character index
 */
function getLineNumber(text: string, charIndex: number): number {
    const beforeText = text.slice(0, charIndex);
    return beforeText.split('\n').length - 1;
}

/**
 * Calculate approximate pixel offset for a line in the editor
 * Useful for positioning overlay elements
 */
export function getLineOffset(lineNumber: number, lineHeight: number = 24): number {
    return lineNumber * lineHeight;
}

/**
 * Check if scene boundaries need resync
 * Returns true if boundaries are stale (e.g., text significantly changed)
 */
export function needsResync(
    storyText: string,
    scenes: Scene[],
    boundaries: SceneBoundary[]
): boolean {
    // If boundary count doesn't match scene count, resync needed
    if (boundaries.length !== scenes.length) {
        return true;
    }

    // Check if any boundary is invalid or doesn't match
    return boundaries.some((boundary) => {
        if (!boundary.isValid || boundary.startIndex === -1) {
            return true;
        }

        const scene = scenes.find(s => s.id === boundary.sceneId);
        if (!scene) return true;

        const textSlice = storyText.slice(boundary.startIndex, boundary.endIndex).trim();
        return textSlice !== scene.description.trim();
    });
}

/**
 * Get statistics about scene boundary detection
 * Useful for debugging and user feedback
 */
export function getBoundaryStats(boundaries: SceneBoundary[]): {
    total: number;
    valid: number;
    invalid: number;
    exactMatches: number;
    fuzzyMatches: number;
    notFound: number;
} {
    return {
        total: boundaries.length,
        valid: boundaries.filter(b => b.isValid).length,
        invalid: boundaries.filter(b => !b.isValid).length,
        exactMatches: boundaries.filter(b => b.matchConfidence === 'exact').length,
        fuzzyMatches: boundaries.filter(b => b.matchConfidence === 'fuzzy').length,
        notFound: boundaries.filter(b => b.matchConfidence === 'none').length,
    };
}
