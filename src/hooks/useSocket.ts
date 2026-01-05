"use client";

/**
 * React hook for managing Socket.io client connection
 * Provides real-time updates for panel generation and async tasks
 * 
 * REFACTORED: Now uses SocketContext for shared singleton connection
 */

import { useEffect, useRef } from "react";
import type {
    PanelUpdatePayload,
    TaskUpdatePayload,
    BatchProgressPayload,
    ProjectUpdatePayload,
} from "@/types/socket";
import { SocketEventType } from "@/types/socket";
import { useSocketContext } from "@/contexts/SocketContext";

export interface UseSocketOptions {
    projectId: string; // Kept for API compatibility, but connection relies on Provider
    onPanelUpdate?: (payload: PanelUpdatePayload) => void;
    onBatchProgress?: (payload: BatchProgressPayload) => void;
    onTaskUpdate?: (payload: TaskUpdatePayload) => void;
    onTaskComplete?: (payload: TaskUpdatePayload) => void;
    onProjectUpdate?: (payload: ProjectUpdatePayload) => void;
    enabled?: boolean; // Controls whether we register listeners
}

export interface UseSocketReturn {
    isConnected: boolean;
    isConnecting: boolean;
    error: string | null;
    reconnect: () => void;
}

export function useSocket({
    projectId: _projectId,
    onPanelUpdate,
    onBatchProgress,
    onTaskUpdate,
    onTaskComplete,
    onProjectUpdate,
    enabled = true,
}: UseSocketOptions): UseSocketReturn {
    const { socket, isConnected, isConnecting, error, reconnect } = useSocketContext();

    // Store callbacks in refs to avoid reconnection on callback changes
    // (In this refactored version, it avoids re-registering listeners)
    const callbacksRef = useRef({
        onPanelUpdate,
        onBatchProgress,
        onTaskUpdate,
        onTaskComplete,
        onProjectUpdate,
    });

    // Update refs when callbacks change
    useEffect(() => {
        callbacksRef.current = {
            onPanelUpdate,
            onBatchProgress,
            onTaskUpdate,
            onTaskComplete,
            onProjectUpdate,
        };
    }, [onPanelUpdate, onBatchProgress, onTaskUpdate, onTaskComplete, onProjectUpdate]);

    // Register listeners on the shared socket
    useEffect(() => {
        if (!socket || !enabled) return;

        const handlePanelUpdate = (payload: PanelUpdatePayload) => {
            console.debug("[useSocket] Panel update received:", payload);
            callbacksRef.current.onPanelUpdate?.(payload);
        };

        const handleBatchProgress = (payload: BatchProgressPayload) => {
            callbacksRef.current.onBatchProgress?.(payload);
        };

        const handleTaskUpdate = (payload: TaskUpdatePayload) => {
            console.debug("[useSocket] Task update received:", payload);
            callbacksRef.current.onTaskUpdate?.(payload);
        };

        const handleTaskComplete = (payload: TaskUpdatePayload) => {
            console.debug("[useSocket] Task complete received:", payload);
            callbacksRef.current.onTaskComplete?.(payload);
        };

        const handleProjectUpdate = (payload: ProjectUpdatePayload) => {
            callbacksRef.current.onProjectUpdate?.(payload);
        };

        socket.on(SocketEventType.PANEL_UPDATE, handlePanelUpdate);
        socket.on(SocketEventType.PANEL_BATCH_PROGRESS, handleBatchProgress);
        socket.on(SocketEventType.TASK_UPDATE, handleTaskUpdate);
        socket.on(SocketEventType.TASK_COMPLETE, handleTaskComplete);
        socket.on(SocketEventType.PROJECT_UPDATE, handleProjectUpdate);

        // Cleanup listeners on unmount or when socket changes
        return () => {
            socket.off(SocketEventType.PANEL_UPDATE, handlePanelUpdate);
            socket.off(SocketEventType.PANEL_BATCH_PROGRESS, handleBatchProgress);
            socket.off(SocketEventType.TASK_UPDATE, handleTaskUpdate);
            socket.off(SocketEventType.TASK_COMPLETE, handleTaskComplete);
            socket.off(SocketEventType.PROJECT_UPDATE, handleProjectUpdate);
        };
    }, [socket, enabled]);

    return {
        isConnected,
        isConnecting,
        error,
        reconnect,
    };
}
