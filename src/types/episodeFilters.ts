/**
 * Shared type definitions for episode filtering and display
 */

import type { Episode } from "@/types/episode";

/**
 * Episode with additional count fields for display
 */
export type EpisodeWithCounts = Episode & {
    panelCount?: number;
    characterCount?: number;
    sceneCount?: number;
};

// Legacy export for backward compatibility
export type ProjectWithCounts = EpisodeWithCounts;

