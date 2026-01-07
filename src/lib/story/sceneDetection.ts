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
}

/**
 * Detect scene boundaries in the story text based on parsed scenes
 * 
 * Algorithm:
 * 1. For each scene, find its description in the storyText
 * 2. Calculate the line number based on character index
 * 3. Return sorted boundaries
 * 
 * Limitations:
 * - Requires exact match of scene.description in storyText
 * - May fail if user edits the text after parsing
 * - Does not handle overlapping or nested scenes
 */
export function detectSceneBoundaries(
    storyText: string,
    scenes: Scene[]
): SceneBoundary[] {
    if (!storyText || !scenes || scenes.length === 0) {
        return [];
    }

    const boundaries: SceneBoundary[] = [];
    const lines = storyText.split('\n');

    scenes.forEach((scene) => {
        // Try to find the scene description in the story text
        // Use trimmed version for more flexible matching
        const searchText = scene.description.trim();
        const startIndex = storyText.indexOf(searchText);

        if (startIndex !== -1) {
            const endIndex = startIndex + searchText.length;
            const lineNumber = getLineNumber(storyText, startIndex);

            boundaries.push({
                sceneId: scene.id,
                sceneOrder: scene.order,
                startIndex,
                endIndex,
                line: lineNumber,
            });
        }
    });

    // Sort by appearance order in text
    return boundaries.sort((a, b) => a.startIndex - b.startIndex);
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

    // Check if any boundary's text slice matches the scene description
    return boundaries.some((boundary) => {
        const scene = scenes.find(s => s.id === boundary.sceneId);
        if (!scene) return true;

        const textSlice = storyText.slice(boundary.startIndex, boundary.endIndex).trim();
        return textSlice !== scene.description.trim();
    });
}
