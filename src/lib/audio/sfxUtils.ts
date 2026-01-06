import type { SoundDesignSpec } from "@/types/episode";

/**
 * Shared utilities for sound effect processing
 */



/**
 * Calculate volume for a sound effect
 * Prioritizes volume field, falls back to intensity-based calculation
 */
export function calculateSFXVolume(sfx: {
    volume?: number;
    intensity?: 'low' | 'medium' | 'high';
}): number {
    if (sfx.volume !== undefined) {
        return sfx.volume;
    }

    // Fallback to intensity-based volume
    switch (sfx.intensity) {
        case 'high':
            return 1.0;
        case 'low':
            return 0.5;
        case 'medium':
        default:
            return 0.7;
    }
}

/**
 * Get trigger time from sound effect, supporting both new and legacy formats
 * @param sfx - Sound effect object (may have triggerTime or startTime)
 * @returns Trigger time in seconds
 */
export function getTriggerTime(sfx: {
    triggerTime?: number;
    startTime?: number;
}): number {
    return sfx.triggerTime ?? (sfx as { startTime?: number }).startTime ?? 0;
}

/**
 * Parse sound design spec from JSON string safely
 */
export function parseSoundDesignSpec(spec: string | null | undefined): SoundDesignSpec | null {
    if (!spec) return null;
    try {
        return JSON.parse(spec) as SoundDesignSpec;
    } catch {
        return null;
    }
}
