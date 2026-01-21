/**
 * Style Locks Utilities
 * 
 * Client-safe utilities for parsing and working with style locks.
 * This module does not import any server-side dependencies.
 */

import type { StyleLocks } from "@/types/style";

/**
 * Parse style locks from JSON string
 * Exported for use in both client and server code
 */
export function parseStyleLocks(styleLocksSource: string | null | undefined): StyleLocks | null {
    if (!styleLocksSource) return null;
    try {
        return JSON.parse(styleLocksSource) as StyleLocks;
    } catch {
        return null;
    }
}
