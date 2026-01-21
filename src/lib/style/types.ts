/**
 * Type definitions for style context resolution
 */

import type { RepresentationType } from "@/lib/style/profiles";

/**
 * Base style fields that can be resolved from Episode or Series
 */
export interface StyleFields {
    colorPalette?: string | null;
    lightingStyle?: string | null;
    textureStyle?: string | null;
    cinematicStyle?: string | null;
    toneGuideline?: string | null;
    globalNegativePrompt?: string | null;
    stylePreset?: string | null;
    styleDetail?: string | null;
}

/**
 * Episode input for style context resolution
 */
export interface EpisodeStyleInput extends StyleFields {
    representationType: RepresentationType;
    series?: (StyleFields & { styleLocks?: string | null }) | null;
}
