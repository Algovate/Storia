/**
 * Series Matching Utilities
 * 
 * Provides utilities for matching episode resources (characters, items, locations)
 * to series resources using explicit refs, exact names, and fuzzy matching.
 */

export interface MatchResult<T> {
    matched: T | undefined;
    method: string;
}

export type MatchMethod = "explicit_ref" | "exact_name" | "fuzzy_match" | "none";

/**
 * Generic function to match an item to a series resource
 * Returns the matched resource and the method used
 */
export function matchToSeries<T>(
    name: string,
    explicitRef: string | null | undefined,
    seriesMap: Map<string, T>,
    findBestMatchFn: (name: string, candidates: string[]) => string | null
): MatchResult<T> {
    let matched: T | undefined;
    let method: string = "none";

    // 1. Explicit Ref
    if (explicitRef) {
        matched = seriesMap.get(explicitRef);
        if (matched) method = "explicit_ref";
    }

    // 2. Exact Name Match
    if (!matched) {
        matched = seriesMap.get(name);
        if (matched) method = "exact_name";
    }

    // 3. Fuzzy Match
    if (!matched) {
        const bestMatch = findBestMatchFn(name, Array.from(seriesMap.keys()));
        if (bestMatch) {
            matched = seriesMap.get(bestMatch);
            method = `fuzzy_match (${bestMatch})`;
        }
    }

    return { matched, method };
}

/**
 * Calculate Levenshtein distance between two strings
 */
export function levenshteinDistance(a: string, b: string): number {
    const matrix: number[][] = [];

    for (let i = 0; i <= b.length; i++) {
        matrix[i] = [i];
    }

    for (let j = 0; j <= a.length; j++) {
        matrix[0][j] = j;
    }

    for (let i = 1; i <= b.length; i++) {
        for (let j = 1; j <= a.length; j++) {
            if (b.charAt(i - 1) === a.charAt(j - 1)) {
                matrix[i][j] = matrix[i - 1][j - 1];
            } else {
                matrix[i][j] = Math.min(
                    matrix[i - 1][j - 1] + 1, // substitution
                    Math.min(
                        matrix[i][j - 1] + 1, // insertion
                        matrix[i - 1][j] + 1 // deletion
                    )
                );
            }
        }
    }

    return matrix[b.length][a.length];
}

/**
 * Find best fuzzy match for a name from a list of candidates
 * Returns the matched name if distance is within threshold, otherwise null
 */
export function findBestMatch(name: string, candidates: string[]): string | null {
    if (!name || !candidates.length) return null;

    const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, '');
    const target = normalize(name);

    let bestMatch = null;
    let minDistance = Infinity;

    // Threshold: Allow 1 edit per 4 characters, roughly. 
    // For short names (< 3 chars), require exact match.
    // For medium names (3-5 chars), allow 1 edit.
    let maxDistance = 0;
    if (target.length <= 2) {
        maxDistance = 0;
    } else if (target.length <= 5) {
        maxDistance = 1;
    } else {
        maxDistance = Math.floor(target.length / 3);
    }

    for (const candidate of candidates) {
        const normalizedCandidate = normalize(candidate);

        // Optimization: check exact substring inclusion first (e.g. "Li" in "Officer Li")
        if (normalizedCandidate.includes(target) || target.includes(normalizedCandidate)) {
            // Check if the length difference is reasonable to consider it a match
            if (Math.abs(normalizedCandidate.length - target.length) <= 3) {
                return candidate;
            }
        }

        const dist = levenshteinDistance(target, normalizedCandidate);
        if (dist < minDistance && dist <= maxDistance) {
            minDistance = dist;
            bestMatch = candidate;
        }
    }

    return bestMatch;
}
