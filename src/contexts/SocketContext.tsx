"use client";

import { createContext, useContext, useEffect, useRef, useState, useCallback, type ReactNode } from "react";
import { io, type Socket } from "socket.io-client";
import type {
    ServerToClientEvents,
    ClientToServerEvents,
} from "@/types/socket";
import { SocketEventType } from "@/types/socket";
import { getSocketUrl } from "@/lib/config/client";

// Typed Socket client
type TypedSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

interface SocketContextValue {
    socket: TypedSocket | null;
    isConnected: boolean;
    isConnecting: boolean;
    error: string | null;
    reconnect: () => void;
    episodeId: string | null;
}

const SocketContext = createContext<SocketContextValue | null>(null);

interface SocketProviderProps {
    children: ReactNode;
    episodeId: string;
    enabled?: boolean;
}

export function SocketProvider({
    children,
    episodeId,
    enabled = true,
}: SocketProviderProps) {
    const socketRef = useRef<TypedSocket | null>(null);
    const [isConnected, setIsConnected] = useState(false);
    const [isConnecting, setIsConnecting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const reconnectAttemptsRef = useRef(0);
    const maxReconnectAttempts = 5;
    const isManuallyDisconnectedRef = useRef(false);

    // Store episodeId in ref for access in callbacks
    const episodeIdRef = useRef(episodeId);
    useEffect(() => {
        episodeIdRef.current = episodeId;

        // Handle room switching if socket exists
        const socket = socketRef.current;
        if (socket?.connected && episodeId) {
            socket.emit(SocketEventType.JOIN_EPISODE, episodeId);
        }
    }, [episodeId]);

    const connect = useCallback(() => {
        if (!enabled) return;
        if (socketRef.current?.connected) return;

        // Clean up existing socket before creating a new one
        if (socketRef.current) {
            socketRef.current.removeAllListeners();
            socketRef.current.disconnect();
            socketRef.current = null;
        }

        isManuallyDisconnectedRef.current = false;
        setIsConnecting(true);
        setError(null);

        console.debug("[SocketProvider] Initializing connection...");

        // Get Socket.io server URL from config (via client-safe utility)
        // Configuration comes from config/app.yaml, following workspace rules
        const socketUrl = getSocketUrl();

        const socket: TypedSocket = io(socketUrl, {
            path: "/api/socket",
            addTrailingSlash: false,
            transports: ["websocket", "polling"],
            reconnection: true,
            reconnectionAttempts: maxReconnectAttempts,
            reconnectionDelay: 1000,
            reconnectionDelayMax: 5000,
        });

        socketRef.current = socket;

        const handleConnect = () => {
            console.debug("[SocketProvider] Connected to server");
            setIsConnected(true);
            setIsConnecting(false);
            setError(null);
            reconnectAttemptsRef.current = 0; // Reset on successful connection

            if (episodeIdRef.current) {
                socket.emit(SocketEventType.JOIN_EPISODE, episodeIdRef.current);
            }
        };

        const handleDisconnect = (reason: string) => {
            console.debug("[SocketProvider] Disconnected:", reason);
            setIsConnected(false);
            // Only manually reconnect if server disconnected us (not if we disconnected)
            if (reason === "io server disconnect" && !isManuallyDisconnectedRef.current) {
                socket.connect();
            }
        };

        const handleConnectError = (err: Error) => {
            reconnectAttemptsRef.current += 1;
            const attemptInfo = reconnectAttemptsRef.current < maxReconnectAttempts 
                ? `(attempt ${reconnectAttemptsRef.current}/${maxReconnectAttempts})`
                : "(max attempts reached)";
            
            // Only log first and last attempts to reduce console noise
            if (reconnectAttemptsRef.current === 1 || reconnectAttemptsRef.current >= maxReconnectAttempts) {
                console.debug("[SocketProvider] Connection error:", err.message, attemptInfo);
            }
            
            setIsConnecting(true); // Set connecting during retry attempts
            
            // Only show error after max attempts to avoid noise
            if (reconnectAttemptsRef.current >= maxReconnectAttempts) {
                setIsConnecting(false);
                setError("WebSocket 连接失败。实时更新功能可能不可用，但应用仍可正常使用。");
                console.warn("[SocketProvider] Max reconnection attempts reached, stopping reconnection");
                // Check if we're likely in development (localhost)
                if (typeof window !== "undefined" && window.location.hostname === "localhost") {
                    console.info("[SocketProvider] 提示: 在开发环境中，请使用 'npm run dev:ws' 启动带 WebSocket 支持的服务器");
                }
            } else {
                setError(null); // Clear error during retry attempts
            }
        };

        socket.on("connect", handleConnect);
        socket.on("disconnect", handleDisconnect);
        socket.on("connect_error", handleConnectError);

    }, [enabled]);

    const reconnect = useCallback(() => {
        reconnectAttemptsRef.current = 0; // Reset attempts on manual reconnect
        if (socketRef.current) {
            socketRef.current.removeAllListeners();
            socketRef.current.disconnect();
            socketRef.current = null;
        }
        setIsConnected(false);
        connect();
    }, [connect]);

    // Cleanup on unmount
    useEffect(() => {
        connect();

        return () => {
            if (socketRef.current) {
                console.debug("[SocketProvider] Cleaning up connection");
                isManuallyDisconnectedRef.current = true;
                socketRef.current.removeAllListeners();
                
                // Only emit leave event if socket is connected
                if (socketRef.current.connected && episodeIdRef.current) {
                    try {
                        socketRef.current.emit(SocketEventType.LEAVE_EPISODE, episodeIdRef.current);
                    } catch (err) {
                        // Ignore errors during cleanup
                        console.debug("[SocketProvider] Error emitting leave event during cleanup:", err);
                    }
                }
                
                // Safely disconnect - socket.io handles disconnecting even if not connected
                try {
                    socketRef.current.disconnect();
                } catch (err) {
                    // Ignore errors during cleanup (socket might already be closed)
                    console.debug("[SocketProvider] Error disconnecting during cleanup:", err);
                }
                socketRef.current = null;
            }
        };
    }, [connect]);

    return (
        <SocketContext.Provider
            value={{
                socket: socketRef.current,
                isConnected,
                isConnecting,
                error,
                reconnect,
                episodeId
            }}
        >
            {children}
        </SocketContext.Provider>
    );
}

export function useSocketContext() {
    const context = useContext(SocketContext);
    if (!context) {
        throw new Error("useSocketContext must be used within a SocketProvider");
    }
    return context;
}