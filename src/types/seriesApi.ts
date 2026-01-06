/**
 * Shared API response types for multi-episode video production
 * Used by API routes and frontend hooks
 */

// ============================================================================
// Consistency Report Types
// ============================================================================

export type IssueSeverity = "blocking" | "warning" | "suggestion";
export type IssueCategory = "timeline" | "plot" | "character" | "pacing" | "completeness" | "continuity";
export type EntityType = "brief" | "thread" | "character" | "scene" | "element" | "event";

export interface ConsistencyIssue {
    id: string;
    severity: IssueSeverity;
    category: IssueCategory;
    title: string;
    description: string;
    entityType?: EntityType;
    entityId?: string;
    episodeNumber?: number;
    suggestion?: string;
}

export interface ConsistencySummary {
    total: number;
    blocking: number;
    warning: number;
    suggestion: number;
    byCategory: Record<IssueCategory, number>;
}

export interface ConsistencyReportResponse {
    issues: ConsistencyIssue[];
    summary: ConsistencySummary;
    checkedAt: string;
}

// ============================================================================
// Batch Production Types
// ============================================================================

export type ProductionStep = "parse" | "panels" | "audio" | "video";
export type ProductionStatus = "idle" | "pending" | "running" | "completed" | "failed";

export interface BatchProductionRequest {
    episodeIds: string[];
    steps: ProductionStep[];
    parallel?: boolean;
}

export interface BatchProductionResponse {
    batchId: string;
    totalTasks: number;
    message: string;
}

export interface EpisodeProductionStatus {
    episodeId: string;
    episodeName: string;
    status: ProductionStatus;
    currentStep?: ProductionStep;
    progress: number;
    error?: string;
    tasks: TaskStatus[];
}

export interface TaskStatus {
    taskId: string;
    type: string;
    status: ProductionStatus;
    progress: number;
    error?: string;
}

export interface BatchStatusResponse {
    batchId: string;
    episodes: EpisodeProductionStatus[];
    summary: {
        total: number;
        pending: number;
        running: number;
        completed: number;
        failed: number;
    };
}

// ============================================================================
// Collection Export Types
// ============================================================================

export interface CollectionExportRequest {
    episodeIds: string[];
    introVideoUrl?: string;
    outroVideoUrl?: string;
    bgmUrl?: string;
    bgmVolume?: number;
}

export interface CollectionExportResponse {
    taskId: string;
    status: "pending" | "processing" | "completed" | "failed";
    episodeCount: number;
    message: string;
}

export interface CollectionExportStatusResponse {
    taskId: string;
    status: "pending" | "processing" | "succeeded" | "failed";
    progress: number;
    error?: string;
    downloadUrl?: string;
    createdAt: string;
    updatedAt: string;
}

export interface CollectionExportMetadata {
    seriesId: string;
    episodeIds: string[];
    introVideoUrl?: string;
    outroVideoUrl?: string;
    bgmUrl?: string;
    bgmVolume: number;
    outputPath: string;
}

// ============================================================================
// Auto Split Types
// ============================================================================

export interface AutoSplitRequest {
    totalStory: string;
    targetEpisodeCount?: number;
    targetDurationPerEpisode?: number;
}

export interface AutoSplitResponse {
    briefs: EpisodeBriefData[];
    totalEpisodes: number;
}

export interface EpisodeBriefData {
    episodeNumber: number;
    title?: string;
    synopsis: string;
    goal?: string;
    hook?: string;
    cliffhanger?: string;
    plotThreadIds?: string[];
}
