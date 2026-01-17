import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";

/**
 * GET /api/audit/media/[logId]
 * Fetch media URLs for a specific audit log
 * This handles all types of audit logs by finding related resources
 */

interface AuditLog {
    id: string;
    type: string;
    action: string | null;
    episodeId: string;
    panelId: string | null;
    createdAt: Date;
}

interface TimeWindow {
    minTime: Date;
    maxTime: Date;
}

// Time tolerance for correlating audit logs with tasks/resources (milliseconds)
const TIME_DELTA_MS = 60 * 1000; // 60 seconds

/**
 * Calculate time window around a given timestamp
 */
function getTimeWindow(timestamp: Date, deltaMs: number = TIME_DELTA_MS): TimeWindow {
    return {
        minTime: new Date(timestamp.getTime() - deltaMs),
        maxTime: new Date(timestamp.getTime() + deltaMs),
    };
}

/**
 * Collect media URLs from an object's properties
 */
function collectMediaUrls(obj: Record<string, any>): string[] {
    const urls: string[] = [];
    const mediaFields = ['imageUrl', 'videoUrl', 'aiVideoUrl', 'audioUrl', 'resultUrl'];

    for (const field of mediaFields) {
        if (obj[field]) {
            urls.push(obj[field]);
        }
    }

    return urls;
}

/**
 * Strategy 1: Get media from associated panel
 */
async function getPanelMedia(log: AuditLog): Promise<string[]> {
    if (!log.panelId) return [];

    const panel = await prisma.panel.findUnique({
        where: { id: log.panelId },
        select: {
            imageUrl: true,
            videoUrl: true,
            aiVideoUrl: true,
            audioUrl: true,
        },
    });

    return panel ? collectMediaUrls(panel) : [];
}

/**
 * Strategy 2: Get media from character reference tasks
 */
async function getCharacterRefMedia(log: AuditLog): Promise<string[]> {
    if (!log.action?.includes("character_ref")) return [];

    const timeWindow = getTimeWindow(log.createdAt);

    const task = await prisma.asyncTask.findFirst({
        where: {
            episodeId: log.episodeId,
            type: "IMAGE_GENERATION",
            status: "SUCCEEDED",
            resultUrl: { not: null },
            createdAt: {
                gte: timeWindow.minTime,
                lte: timeWindow.maxTime,
            },
        },
        orderBy: { createdAt: "desc" },
        select: { resultUrl: true },
    });

    return task?.resultUrl ? [task.resultUrl] : [];
}

/**
 * Strategy 3: Get media from scene references
 */
async function getSceneRefMedia(log: AuditLog): Promise<string[]> {
    if (!log.action?.includes("scene")) return [];

    const timeWindow = getTimeWindow(log.createdAt);

    // First, get story IDs for this episode
    const stories = await prisma.story.findMany({
        where: { episodeId: log.episodeId },
        select: { id: true },
    });

    if (stories.length === 0) return [];

    const storyIds = stories.map(s => s.id);

    // Find scene reference created around the same time
    const sceneRef = await prisma.sceneReferenceImage.findFirst({
        where: {
            scene: {
                storyId: { in: storyIds },
            },
            createdAt: {
                gte: timeWindow.minTime,
                lte: timeWindow.maxTime,
            },
        },
        orderBy: { createdAt: "desc" },
        select: { imageUrl: true },
    });

    return sceneRef?.imageUrl ? [sceneRef.imageUrl] : [];
}

/**
 * Main handler
 */
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ logId: string }> }
) {
    try {
        const { logId } = await params;

        // Get the audit log
        const log = await prisma.directorAuditLog.findUnique({
            where: { id: logId },
            select: {
                id: true,
                type: true,
                action: true,
                episodeId: true,
                panelId: true,
                createdAt: true,
            },
        });

        if (!log) {
            return NextResponse.json(
                { error: "Audit log not found" },
                { status: 404 }
            );
        }

        // Execute all strategies in parallel
        const [panelMedia, characterMedia, sceneMedia] = await Promise.all([
            getPanelMedia(log),
            getCharacterRefMedia(log),
            getSceneRefMedia(log),
        ]);

        // Combine and deduplicate URLs
        const allUrls = [...panelMedia, ...characterMedia, ...sceneMedia];
        const uniqueUrls = [...new Set(allUrls)];

        return NextResponse.json({
            mediaUrls: uniqueUrls,
        });
    } catch (error) {
        console.error("[API] Error fetching audit media:", error);
        return NextResponse.json(
            { error: "Failed to fetch audit media" },
            { status: 500 }
        );
    }
}
