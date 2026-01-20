/**
 * Server-side Socket.io utilities for broadcasting real-time updates
 */

import type { Server as SocketIOServer } from "socket.io";
import type {
    ServerToClientEvents,
    ClientToServerEvents,
    SocketData,
    PanelUpdatePayload,
    TaskUpdatePayload,
    BatchProgressPayload,
    EpisodeUpdatePayload,
} from "@/types/socket";
import { SocketEventType } from "@/types/socket";
import { logger } from "@/lib/infra/logger";

// Type alias for our typed Socket.io server
type TypedSocketServer = SocketIOServer<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>;

// Global Socket.io instance (set by custom server)
// Use globalThis to persist across HMR in development
const globalForSocket = globalThis as unknown as { io: TypedSocketServer | null };

/**
 * Set the global Socket.io instance
 * Called by the custom server during initialization
 */
export function setSocketIO(socketIO: TypedSocketServer): void {
    globalForSocket.io = socketIO;
    logger.debug("[Socket] Socket.io instance registered");
}

/**
 * Get the Socket.io instance
 * Returns null if not initialized (e.g., during build or non-custom server mode)
 */
export function getSocketIO(): TypedSocketServer | null {
    return globalForSocket.io || null;
}

/**
 * Get the episode room name
 */
function getEpisodeRoom(episodeId: string): string {
    return `episode:${episodeId}`;
}

/**
 * Helper to emit a socket event with logging
 * Type-safe wrapper for Socket.io emit
 */
function emitWithLogging<T extends { episodeId: string }>(
    eventType: SocketEventType.PANEL_UPDATE | SocketEventType.PANEL_BATCH_PROGRESS | SocketEventType.TASK_UPDATE | SocketEventType.TASK_COMPLETE | SocketEventType.EPISODE_UPDATE,
    payload: T,
    room: string,
    logData?: Record<string, unknown>
): void {
    const io = getSocketIO();
    if (!io) {
        logger.debug(`[Socket] Socket.io not initialized, skipping ${eventType} broadcast`);
        return;
    }

    // Type assertion is safe here because we've constrained eventType to valid ServerToClientEvents keys
    io.to(room).emit(eventType as keyof ServerToClientEvents, payload as never);
    logger.debug(`[Socket] Emitted ${eventType} to room ${room}`, logData);
}

/**
 * Emit a panel update to all clients in the episode room
 */
export function emitPanelUpdate(payload: PanelUpdatePayload): void {
    const room = getEpisodeRoom(payload.episodeId);
    emitWithLogging(SocketEventType.PANEL_UPDATE, payload, room, {
        panelId: payload.panelId,
        status: payload.status,
    });
}

/**
 * Emit batch progress update
 */
export function emitBatchProgress(payload: BatchProgressPayload): void {
    const io = getSocketIO();
    if (!io) return;

    const room = getEpisodeRoom(payload.episodeId);
    io.to(room).emit(SocketEventType.PANEL_BATCH_PROGRESS, payload);
}

/**
 * Emit a task update to all clients in the episode room
 */
export function emitTaskUpdate(payload: TaskUpdatePayload): void {
    const room = getEpisodeRoom(payload.episodeId);
    emitWithLogging(SocketEventType.TASK_UPDATE, payload, room, {
        taskId: payload.taskId,
        status: payload.status,
    });
}

/**
 * Emit task completion event
 */
export function emitTaskComplete(payload: TaskUpdatePayload): void {
    const room = getEpisodeRoom(payload.episodeId);
    emitWithLogging(SocketEventType.TASK_COMPLETE, payload, room, {
        taskId: payload.taskId,
    });
}

/**
 * Emit an episode update to all clients in the episode room
 */
export function emitEpisodeUpdate(payload: EpisodeUpdatePayload): void {
    const io = getSocketIO();
    if (!io) return;

    const room = getEpisodeRoom(payload.episodeId);
    io.to(room).emit(SocketEventType.EPISODE_UPDATE, payload);
}

/**
 * Check if Socket.io is available
 */
export function isSocketAvailable(): boolean {
    return getSocketIO() !== null;
}
