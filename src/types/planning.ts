/**
 * Planning Types
 * Shared types for series planning features (outline, episode briefs)
 */

export interface SeriesOutline {
    id: string;
    seriesId: string;
    logline: string;
    genre?: string | null;
    targetLength?: number | null;
    rawOutline?: string | null;
    parsedArcs?: unknown;
    updatedAt?: string;
}

export interface EpisodeBrief {
    id: string;
    seriesId: string;
    outlineId: string;
    episodeNumber: number;
    title?: string | null;
    synopsis: string;
    goal?: string | null;
    hook?: string | null;
    cliffhanger?: string | null;
    status: 'draft' | 'approved' | 'generated';
    plotThreadActions?: unknown;
    focusCharacters?: unknown;
}

export type EpisodeBriefStatus = EpisodeBrief['status'];

/** Form state for SeriesOutline (allows empty id for new outlines) */
export interface SeriesOutlineFormState {
    id: string;
    logline: string;
    genre: string;
    targetLength?: number;
    rawOutline: string;
}
