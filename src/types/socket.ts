/**
 * WebSocket Event Types for real-time updates
 */

import type { PanelKeyframe } from "@/types/keyframes";

// Event type enum for type safety
export enum SocketEventType {
    // Panel-related events
    PANEL_UPDATE = "panel:update",
    PANEL_BATCH_PROGRESS = "panel:batch_progress",

    // Task-related events  
    TASK_UPDATE = "task:update",
    TASK_COMPLETE = "task:complete",

    // Episode-level events
    EPISODE_UPDATE = "episode:update",

    // Connection events
    JOIN_EPISODE = "join:episode",
    LEAVE_EPISODE = "leave:episode",
}

// Panel update payload
export interface PanelUpdatePayload {
    panelId: string;
    episodeId: string;
    status: string;
    imageUrl?: string | null;
    endImageUrl?: string | null;
    keyframes?: PanelKeyframe[] | string | null;
    audioUrl?: string | null;
    videoUrl?: string | null;
    errorMessage?: string | null;
    order?: number;
}

// Batch progress payload
export interface BatchProgressPayload {
    episodeId: string;
    current: number;
    total: number;
    type: "image" | "audio" | "video";
    currentPanelOrder?: number;
}

// Task update payload
export interface TaskUpdatePayload {
    taskId: string;
    episodeId: string;
    panelId?: string | null;
    status: string;
    progress?: number;
    resultUrl?: string | null;
    error?: string | null;
    metadata?: unknown;
}

// Episode update payload
export interface EpisodeUpdatePayload {
    episodeId: string;
    status?: string;
    panelCount?: number;
    generatedCount?: number;
}

// Union type for all payloads
export type SocketPayload =
    | PanelUpdatePayload
    | BatchProgressPayload
    | TaskUpdatePayload
    | EpisodeUpdatePayload;

// Server-to-client events
export interface ServerToClientEvents {
    [SocketEventType.PANEL_UPDATE]: (payload: PanelUpdatePayload) => void;
    [SocketEventType.PANEL_BATCH_PROGRESS]: (payload: BatchProgressPayload) => void;
    [SocketEventType.TASK_UPDATE]: (payload: TaskUpdatePayload) => void;
    [SocketEventType.TASK_COMPLETE]: (payload: TaskUpdatePayload) => void;
    [SocketEventType.EPISODE_UPDATE]: (payload: EpisodeUpdatePayload) => void;
}

// Client-to-server events
export interface ClientToServerEvents {
    [SocketEventType.JOIN_EPISODE]: (episodeId: string) => void;
    [SocketEventType.LEAVE_EPISODE]: (episodeId: string) => void;
}

// Socket data interface
export interface SocketData {
    episodeId?: string;
}
