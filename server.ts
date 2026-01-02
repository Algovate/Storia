/**
 * Custom Next.js server with Socket.io integration
 * 
 * This server wraps the Next.js request handler and adds WebSocket support
 * for real-time updates during panel generation and async task tracking.
 */

import { createServer } from "http";
import { parse } from "url";
import next from "next";
import { Server as SocketIOServer } from "socket.io";
import type {
    ServerToClientEvents,
    ClientToServerEvents,
    SocketData,
} from "./src/types/socket";
import { SocketEventType } from "./src/types/socket";
import { setSocketIO } from "./src/lib/socket";
import { getAppConfig, getEnvInt } from "./src/lib/config/server";

// Load config from YAML with env var overrides
const appConfig = getAppConfig();
const dev = process.env.NODE_ENV !== "production";
const hostname = process.env.HOSTNAME || appConfig.server.hostname;
const port = getEnvInt("PORT", appConfig.server.port);

// Create Next.js app
const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app.prepare().then(() => {
    // Create HTTP server
    const httpServer = createServer((req, res) => {
        const parsedUrl = parse(req.url!, true);
        handle(req, res, parsedUrl);
    });

    // Initialize Socket.io with typed events
    const io = new SocketIOServer<ClientToServerEvents, ServerToClientEvents, Record<string, never>, SocketData>(httpServer, {
        path: appConfig.server.socket_path,
        addTrailingSlash: false,
        cors: {
            origin: dev ? "*" : appConfig.server.cors_origin,
            methods: ["GET", "POST"],
        },
        // Connection settings from config
        pingTimeout: appConfig.server.ping_timeout,
        pingInterval: appConfig.server.ping_interval,
    });

    // Register the Socket.io instance globally for API routes to use
    // Note: Socket.IO automatically handles WebSocket upgrades for its configured path
    setSocketIO(io);

    // Handle socket connections
    io.on("connection", (socket) => {
        console.log(`[Socket] Client connected: ${socket.id}`);

        // Handle joining a project room
        socket.on(SocketEventType.JOIN_PROJECT, (projectId: string) => {
            const room = `project:${projectId}`;
            socket.join(room);
            socket.data.projectId = projectId;
            console.log(`[Socket] Client ${socket.id} joined room: ${room}`);
        });

        // Handle leaving a project room
        socket.on(SocketEventType.LEAVE_PROJECT, (projectId: string) => {
            const room = `project:${projectId}`;
            socket.leave(room);
            console.log(`[Socket] Client ${socket.id} left room: ${room}`);
        });

        // Handle disconnect
        socket.on("disconnect", (reason) => {
            console.log(`[Socket] Client disconnected: ${socket.id}, reason: ${reason}`);
        });
    });

    // Start the server
    httpServer.listen(port, () => {
        console.log(`> Ready on http://${hostname}:${port}`);
        console.log(`> Socket.io server running on path: ${appConfig.server.socket_path}`);
    });
});
