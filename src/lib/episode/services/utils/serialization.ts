/**
 * Serialization Utilities
 * 
 * Helper functions for serializing data structures for database storage.
 */

import type { EvidenceRef } from "@/lib/types/story";

/**
 * Helper to serialize string arrays, Evidence arrays, or single strings into JSON
 */
export function serializeList(
    data: string | string[] | EvidenceRef[] | undefined | null
): string | null {
    if (!data) return null;
    return Array.isArray(data)
        ? JSON.stringify(data)
        : (typeof data === "string" ? JSON.stringify([data]) : null);
}
