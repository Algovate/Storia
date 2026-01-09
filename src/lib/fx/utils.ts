import type { FxConfig } from "./types";

/**
 * Parse FX configuration from JSON string
 * @param raw - JSON string or null/undefined
 * @returns Array of FxConfig or null if invalid
 */
export function parseFxConfig(raw: string | null | undefined): FxConfig[] | null {
    if (!raw) return null;

    try {
        const parsed = JSON.parse(raw);

        if (!Array.isArray(parsed)) return null;

        // Validate each item has required fields
        return parsed.filter((item) =>
            item &&
            typeof item.type === "string" &&
            typeof item.strength === "number"
        );
    } catch {
        return null;
    }
}

/**
 * Serialize FX configuration to JSON string
 * @param config - FxConfig or array of FxConfig
 * @returns JSON string
 */
export function serializeFxConfig(config: FxConfig | FxConfig[]): string {
    const arr = Array.isArray(config) ? config : [config];
    return JSON.stringify(arr);
}

/**
 * Check if FX is enabled for a panel
 * @param fxConfig - Raw FX config string
 * @returns boolean
 */
export function isFxEnabled(fxConfig: string | null | undefined): boolean {
    const parsed = parseFxConfig(fxConfig);
    return !!parsed && parsed.length > 0;
}
