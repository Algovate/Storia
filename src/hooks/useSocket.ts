"use client";

/**
 * React hook for managing Socket.io client connection
 * Provides real-time updates for panel generation and async tasks
 */

import { useEffect, useRef, useState, useCallback } from "react";
import { io, Socket } from "socket.io-client";
import type {
    ServerToClientEvents,
    ClientToServerEvents,
    PanelUpdatePayload,
    TaskUpdatePayload,
    BatchProgressPayload,
    ProjectUpdatePayload,
} from "@/types/socket";
import { SocketEventType } from "@/types/socket";

// Typed Socket client
type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export interface UseSocketOptions {
    projectId: string;
    onPanelUpdate?: (payload: PanelUpdatePayload) => void;
    onBatchProgress?: (payload: BatchProgressPayload) => void;
    onTaskUpdate?: (payload: TaskUpdatePayload) => void;
    onTaskComplete?: (payload: TaskUpdatePayload) => void;
    onProjectUpdate?: (payload: ProjectUpdatePayload) => void;
    enabled?: boolean; // Default true
}

export interface UseSocketReturn {
    isConnected: boolean;
    isConnecting: boolean;
    error: string | null;
    reconnect: () => void;
}

export function useSocket({
    projectId,
    onPanelUpdate,
    onBatchProgress,
    onTaskUpdate,
    onTaskComplete,
    onProjectUpdate,
    enabled = true,
}: UseSocketOptions): UseSocketReturn {
    const socketRef = useRef<TypedSocket | null>(null);
    const [isConnected, setIsConnected] = useState(false);
    const [isConnecting, setIsConnecting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Store callbacks in refs to avoid reconnection on callback changes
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

    // Store projectId in ref to access inside callbacks without dependency
    const projectIdRef = useRef(projectId);
    useEffect(() => {
        projectIdRef.current = projectId;

        // Handle room switching within existing connection
        const socket = socketRef.current;
        if (socket?.connected && projectId) {
            socket.emit(SocketEventType.JOIN_PROJECT, projectId);
        }
    }, [projectId]);

    // Initialize socket connection
    const connect = useCallback(() => {
        if (socketRef.current?.connected) return;
        if (!enabled) return;

        setIsConnecting(true);
        setError(null);

        // Create socket connection
        const socket: TypedSocket = io({
            path: "/api/socket",
            addTrailingSlash: false,
            transports: ["websocket", "polling"],
            reconnection: true,
            reconnectionAttempts: 5,
            reconnectionDelay: 1000,
            reconnectionDelayMax: 5000,
        });

        socketRef.current = socket;

        // Connection handlers
        socket.on("connect", () => {
            console.debug("[useSocket] Connected to server");
            setIsConnected(true);
            setIsConnecting(false);
            setError(null);

            // Join project room using ref
            if (projectIdRef.current) {
                socket.emit(SocketEventType.JOIN_PROJECT, projectIdRef.current);
            }
        });

        socket.on("disconnect", (reason) => {
            console.debug("[useSocket] Disconnected:", reason);
            setIsConnected(false);

            if (reason === "io server disconnect") {
                // Server initiated disconnect, need manual reconnect
                socket.connect();
            }
        });

        socket.on("connect_error", (err) => {
            console.debug("[useSocket] Connection error:", err.message);
            setIsConnecting(false);
            setError(err.message);
        });

        // Event handlers - use refs to always have latest callbacks
        socket.on(SocketEventType.PANEL_UPDATE, (payload) => {
            console.debug("[useSocket] Panel update received:", payload);
            callbacksRef.current.onPanelUpdate?.(payload);
        });

        socket.on(SocketEventType.PANEL_BATCH_PROGRESS, (payload) => {
            callbacksRef.current.onBatchProgress?.(payload);
        });

        socket.on(SocketEventType.TASK_UPDATE, (payload) => {
            console.debug("[useSocket] Task update received:", payload);
            callbacksRef.current.onTaskUpdate?.(payload);
        });

        socket.on(SocketEventType.TASK_COMPLETE, (payload) => {
            console.debug("[useSocket] Task complete received:", payload);
            callbacksRef.current.onTaskComplete?.(payload);
        });

        socket.on(SocketEventType.PROJECT_UPDATE, (payload) => {
            callbacksRef.current.onProjectUpdate?.(payload);
        });
    }, [enabled]); // Removed projectId dependency

    // Reconnect function
    const reconnect = useCallback(() => {
        if (socketRef.current) {
            socketRef.current.disconnect();
            socketRef.current = null;
        }
        setIsConnected(false);
        connect();
    }, [connect]);

    // Connect on mount, disconnect on unmount
    useEffect(() => {
        connect();

        return () => {
            if (socketRef.current) {
                // Leave project room before disconnecting
                if (projectIdRef.current) {
                    socketRef.current.emit(SocketEventType.LEAVE_PROJECT, projectIdRef.current);
                }
                socketRef.current.disconnect();
                socketRef.current = null;
            }
        };
    }, [connect]); // Removed projectId dependency

    return {
        isConnected,
        isConnecting,
        error,
        reconnect,
    };
}
