/**
 * WebSocket Event Types for real-time updates
 */

// Event type enum for type safety
export enum SocketEventType {
    // Panel-related events
    PANEL_UPDATE = "panel:update",
    PANEL_BATCH_PROGRESS = "panel:batch_progress",

    // Task-related events  
    TASK_UPDATE = "task:update",
    TASK_COMPLETE = "task:complete",

    // Project-level events
    PROJECT_UPDATE = "project:update",

    // Connection events
    JOIN_PROJECT = "join:project",
    LEAVE_PROJECT = "leave:project",
}

// Panel update payload
export interface PanelUpdatePayload {
    panelId: string;
    projectId: string;
    status: string;
    imageUrl?: string | null;
    endImageUrl?: string | null;
    audioUrl?: string | null;
    videoUrl?: string | null;
    errorMessage?: string | null;
    order?: number;
}

// Batch progress payload
export interface BatchProgressPayload {
    projectId: string;
    current: number;
    total: number;
    type: "image" | "audio" | "video";
    currentPanelOrder?: number;
}

// Task update payload
export interface TaskUpdatePayload {
    taskId: string;
    projectId: string;
    panelId?: string | null;
    status: string;
    progress?: number;
    resultUrl?: string | null;
    error?: string | null;
    metadata?: unknown;
}

// Project update payload
export interface ProjectUpdatePayload {
    projectId: string;
    status?: string;
    panelCount?: number;
    generatedCount?: number;
}

// Union type for all payloads
export type SocketPayload =
    | PanelUpdatePayload
    | BatchProgressPayload
    | TaskUpdatePayload
    | ProjectUpdatePayload;

// Server-to-client events
export interface ServerToClientEvents {
    [SocketEventType.PANEL_UPDATE]: (payload: PanelUpdatePayload) => void;
    [SocketEventType.PANEL_BATCH_PROGRESS]: (payload: BatchProgressPayload) => void;
    [SocketEventType.TASK_UPDATE]: (payload: TaskUpdatePayload) => void;
    [SocketEventType.TASK_COMPLETE]: (payload: TaskUpdatePayload) => void;
    [SocketEventType.PROJECT_UPDATE]: (payload: ProjectUpdatePayload) => void;
}

// Client-to-server events
export interface ClientToServerEvents {
    [SocketEventType.JOIN_PROJECT]: (projectId: string) => void;
    [SocketEventType.LEAVE_PROJECT]: (projectId: string) => void;
}

// Socket data interface
export interface SocketData {
    projectId?: string;
}
