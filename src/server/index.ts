/**
 * Custom Next.js server with Socket.io integration
 * 
 * This server wraps the Next.js request handler and adds WebSocket support
 * for real-time updates during panel generation and async task tracking.
 */

import express, { type Request, type Response } from "express";
import { createServer } from "http";
import path from "path";
import next from "next";
import { Server as SocketIOServer } from "socket.io";
import type {
    ServerToClientEvents,
    ClientToServerEvents,
    SocketData,
} from "../types/socket";
import { SocketEventType } from "../types/socket";
import { setSocketIO } from "../lib/ws";
import { getAppConfig, getEnvInt } from "../lib/config/server";
import prisma from "../lib/infra/db";
import { processEpisodeTasks, processSeriesTasks } from "../lib/tasks/poller";
import { preloadUuid } from "../lib/utils/uuid";

// Load config from YAML with env var overrides
const appConfig = getAppConfig();
const dev = process.env.NODE_ENV !== "production";
const hostname = process.env.HOSTNAME || appConfig.server.hostname;
const port = getEnvInt("PORT", appConfig.server.port);
const taskPollIntervalMs = getEnvInt("TASK_POLL_INTERVAL_MS", 5000);

// Create Next.js app
const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app.prepare().then(async () => {
    // Preload uuid module for synchronous access in compiled CommonJS code
    await preloadUuid();

    // -----------------------
    // Express app
    // -----------------------
    const expressApp = express();

    // Serve dynamic resources from public/
    const dynamicDirs = ["images", "audio", "video", "exports"];
    dynamicDirs.forEach((dir) => {
        expressApp.use(
            `/${dir}`,
            express.static(path.join(process.cwd(), `public/${dir}`), {
                fallthrough: false, // 文件不存在直接 404
            })
        );
    });

    // Fallback: Next handler for all other requests
    expressApp.all(/(.*)/, (req: Request, res: Response) => {
        return handle(req, res);
    });

    // Create HTTP server
    const httpServer = createServer(expressApp);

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

        // Handle joining an episode room
        socket.on(SocketEventType.JOIN_EPISODE, (episodeId: string) => {
            const room = `episode:${episodeId}`;
            socket.join(room);
            socket.data.episodeId = episodeId;
            console.log(`[Socket] Client ${socket.id} joined room: ${room}`);
        });

        // Handle leaving an episode room
        socket.on(SocketEventType.LEAVE_EPISODE, (episodeId: string) => {
            const room = `episode:${episodeId}`;
            socket.leave(room);
            console.log(`[Socket] Client ${socket.id} left room: ${room}`);
        });

        // Handle disconnect
        socket.on("disconnect", (reason) => {
            console.log(`[Socket] Client disconnected: ${socket.id}, reason: ${reason}`);
        });
    });

    // Verify database is ready before starting task poller
    let isDatabaseReady = false;
    const checkDatabaseReady = async (): Promise<boolean> => {
        try {
            // Try a simple query to verify database and tables exist
            await prisma.$queryRaw`SELECT 1`;
            // Check if AsyncTask table exists by attempting a count query
            await prisma.asyncTask.count();
            return true;
        } catch (error: any) {
            // P2021 = Table does not exist (migrations not run yet)
            if (error?.code === 'P2021') {
                return false;
            }
            // Other errors might be transient, log but don't fail
            console.warn("[TaskPoll] Database check failed, will retry:", error?.code || error?.message);
            return false;
        }
    };

    // Wait for database to be ready (with timeout)
    const waitForDatabase = async (maxAttempts = 20, delayMs = 1000) => {
        for (let i = 0; i < maxAttempts; i++) {
            if (await checkDatabaseReady()) {
                isDatabaseReady = true;
                console.log("[TaskPoll] Database ready, starting task poller");
                return;
            }
            if (i < maxAttempts - 1) {
                await new Promise(resolve => setTimeout(resolve, delayMs));
            }
        }
        console.warn("[TaskPoll] Database not ready after max attempts, task poller will start with error handling");
        isDatabaseReady = false;
    };

    let isTaskPollRunning = false;
    const pollTasksLoop = async () => {
        if (isTaskPollRunning) return;
        if (!isDatabaseReady) {
            // Try to check if database is ready now
            isDatabaseReady = await checkDatabaseReady();
            if (!isDatabaseReady) {
                return; // Skip this poll cycle
            }
        }
        isTaskPollRunning = true;
        try {
            const episodes = await prisma.asyncTask.findMany({
                where: { status: { in: ["PENDING", "RUNNING"] } },
                select: { episodeId: true },
                distinct: ["episodeId"],
            });

            for (const { episodeId } of episodes) {
                await processEpisodeTasks(episodeId);
            }

            const seriesList = await prisma.seriesAsyncTask.findMany({
                where: { status: { in: ["PENDING", "RUNNING"] } },
                select: { seriesId: true },
                distinct: ["seriesId"],
            });

            for (const { seriesId } of seriesList) {
                await processSeriesTasks(seriesId);
            }
        } catch (error: any) {
            // P2021 = Table does not exist - this is expected during initial setup
            if (error?.code === 'P2021') {
                isDatabaseReady = false;
                // Silently skip - database migrations may still be running
                return;
            }
            console.error("[TaskPoll] Background poll failed:", error);
        } finally {
            isTaskPollRunning = false;
        }
    };

    // Wait for database, then start polling
    waitForDatabase().then(() => {
        pollTasksLoop();
        setInterval(pollTasksLoop, taskPollIntervalMs);
    });

    // Start the server
    httpServer.listen(port, () => {
        console.log(`> Ready on http://${hostname}:${port}`);
        console.log(`> Socket.io server running on path: ${appConfig.server.socket_path}`);
    });
});
