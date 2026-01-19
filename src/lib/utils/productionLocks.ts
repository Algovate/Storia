/**
 * Production Locks Utilities
 * Shared utilities for parsing and working with production locks
 */

/**
 * Parse production locks from Series or Episode data
 * Handles both string (JSON) and object formats
 * 
 * @param productionLocks - Production locks value (string, object, or null/undefined)
 * @returns Parsed production locks object, or empty object if invalid
 */
export function parseProductionLocks(
    productionLocks: string | Record<string, unknown> | null | undefined
): Record<string, unknown> {
    if (!productionLocks) return {};
    
    try {
        return typeof productionLocks === "string"
            ? JSON.parse(productionLocks)
            : productionLocks;
    } catch {
        return {};
    }
}
