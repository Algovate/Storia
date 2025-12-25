/**
 * Unified subtitle type definitions
 * Used across both client-side and server-side subtitle rendering
 */

/**
 * Controls which subtitles to display:
 * - "all": Show all subtitles (dialogue + SFX)
 * - "dialogue": Show only dialogue bubbles
 * - "sfx": Show only sound effects
 * - "none": Hide all subtitles
 */
export type SubtitleType = "all" | "dialogue" | "sfx" | "none";
