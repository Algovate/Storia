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
    episodeId?: string | null;
    linkedEpisode?: {
        id: string;
        status: string;
        thumbnailUrl?: string | null;
    } | null;
    episodeNumber: number;
    title?: string | null;
    synopsis: string;
    goal?: string | null;
    hook?: string | null;
    cliffhanger?: string | null;
    status: 'draft' | 'approved' | 'generated';
    plotThreadActions?: unknown;
    focusCharacters?: unknown;

    // 分集来源追踪
    splitSource?: string | null;
    splitMethod?: 'ai' | 'manual' | 'hybrid' | null;
    splitConfidence?: number | null;
    arcId?: string | null;
    sourceChapterIds?: string | null;

    // Additional fields for compatibility
    createdAt?: string;
    updatedAt?: string;
}

export type EpisodeBriefStatus = EpisodeBrief['status'];

/** Form state for SeriesOutline (allows empty id for new outlines) */
export interface SeriesOutlineFormState {
    id: string;
    logline: string;
    genre: string;
    targetLength?: number;
    rawOutline?: string;
    parsedChapters?: string | null; // JSON string
    parsedArcs?: string | null; // JSON string
    sourceMaterialId?: string | null;
    storyBible?: string | null; // JSON string - Series Bible / Knowledge Base
}

/** 自动分集请求 */
export interface AutoSplitRequest {
    rawText: string;
    targetEpisodes?: number;
    targetDuration?: number; // 分钟
    splitStrategy?: 'plot_points' | 'even' | 'hybrid';
}

/** 自动分集结果 */
export interface AutoSplitResult {
    briefs: EpisodeBrief[];
    totalWords: number;
    avgWordsPerEpisode: number;
}

/** 批量创建剧集请求 */
export interface BatchCreateRequest {
    briefIds: string[];
}

/** 批量创建剧集结果 */
export interface BatchCreateResult {
    createdEpisodes: Array<{ briefId: string; episodeId: string }>;
    failed: Array<{ briefId: string; error: string }>;
}
