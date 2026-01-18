"use client";

import { createContext, useContext, useEffect, useRef, useState, useCallback, ReactNode } from "react";
import { io, Socket } from "socket.io-client";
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
            reconnectionAttempts: 5,
            reconnectionDelay: 1000,
            reconnectionDelayMax: 5000,
        });

        socketRef.current = socket;

        socket.on("connect", () => {
            console.debug("[SocketProvider] Connected to server");
            setIsConnected(true);
            setIsConnecting(false);
            setError(null);

            if (episodeIdRef.current) {
                socket.emit(SocketEventType.JOIN_EPISODE, episodeIdRef.current);
            }
        });

        socket.on("disconnect", (reason) => {
            console.debug("[SocketProvider] Disconnected:", reason);
            setIsConnected(false);
            if (reason === "io server disconnect") {
                socket.connect();
            }
        });

        socket.on("connect_error", (err) => {
            console.debug("[SocketProvider] Connection error:", err.message);
            setIsConnecting(false);
            setError(err.message);
        });

    }, [enabled]);

    const reconnect = useCallback(() => {
        if (socketRef.current) {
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
                if (episodeIdRef.current) {
                    socketRef.current.emit(SocketEventType.LEAVE_EPISODE, episodeIdRef.current);
                }
                socketRef.current.disconnect();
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
