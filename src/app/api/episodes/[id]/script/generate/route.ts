import type { NextRequest } from "next/server";
import { getEpisodeId, handleApiError, successResponse } from "@/lib/api/utils";
import prisma from "@/lib/infra/db";
import { generateScriptFromPanels } from "@/lib/ai/story/scriptGeneratorFromPanels";

/**
 * POST /api/episodes/[id]/script/generate
 * Generate a real script from panels and scenes
 */
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);
        const {
            groupByScene = true,
            includeSceneInfo = true,
            includeCameraInfo = true,
            includeDuration = true,
            includeShotTimeline = false,
        } = await request.json().catch(() => ({}));

        // Fetch episode with panels and scenes
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                panels: {
                    orderBy: { order: "asc" },
                    select: {
                        id: true,
                        order: true,
                        sceneId: true,
                        action: true,
                        dialogue: true,
                        narration: true,
                        emotion: true,
                        cameraType: true,
                        cameraAngle: true,
                        cameraMotion: true,
                        charactersOnScreen: true,
                        targetVideoDuration: true,
                        videoDuration: true,
                        shotTimeline: true, // Include shotTimeline
                    },
                },
                story: {
                    include: {
                        scenes: {
                            orderBy: { order: "asc" },
                            select: {
                                id: true,
                                order: true,
                                name: true,
                                description: true,
                                mood: true,
                            },
                        },
                    },
                },
            },
        });

        if (!episode) {
            return successResponse({ error: "Episode not found" }, 404);
        }

        // Generate script from panels
        const script = generateScriptFromPanels(
            episode.panels,
            episode.story?.scenes,
            {
                groupByScene,
                includeSceneInfo,
                includeCameraInfo,
                includeDuration,
                includeShotTimeline,
            }
        );

        return successResponse({
            script,
            panelCount: episode.panels.length,
            sceneCount: episode.story?.scenes?.length || 0,
        });
    } catch (error) {
        return handleApiError(error, "generate script");
    }
}

/**
 * GET /api/episodes/[id]/script/generate
 * Get the generated script (same as POST but without options)
 */
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);
        const searchParams = request.nextUrl.searchParams;
        const groupByScene = searchParams.get("groupByScene") !== "false";
        const includeSceneInfo = searchParams.get("includeSceneInfo") !== "false";
        const includeCameraInfo = searchParams.get("includeCameraInfo") !== "false";
        const includeDuration = searchParams.get("includeDuration") !== "false";
        const includeShotTimeline = searchParams.get("includeShotTimeline") === "true";

        // Fetch episode with panels and scenes
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                panels: {
                    orderBy: { order: "asc" },
                    select: {
                        id: true,
                        order: true,
                        sceneId: true,
                        action: true,
                        dialogue: true,
                        narration: true,
                        emotion: true,
                        cameraType: true,
                        cameraAngle: true,
                        cameraMotion: true,
                        charactersOnScreen: true,
                        targetVideoDuration: true,
                        videoDuration: true,
                        shotTimeline: true, // Include shotTimeline
                    },
                },
                story: {
                    include: {
                        scenes: {
                            orderBy: { order: "asc" },
                            select: {
                                id: true,
                                order: true,
                                name: true,
                                description: true,
                                mood: true,
                            },
                        },
                    },
                },
            },
        });

        if (!episode) {
            return successResponse({ error: "Episode not found" }, 404);
        }

        // Generate script from panels
        const script = generateScriptFromPanels(
            episode.panels,
            episode.story?.scenes,
            {
                groupByScene,
                includeSceneInfo,
                includeCameraInfo,
                includeDuration,
                includeShotTimeline,
            }
        );

        return successResponse({
            script,
            panelCount: episode.panels.length,
            sceneCount: episode.story?.scenes?.length || 0,
        });
    } catch (error) {
        return handleApiError(error, "generate script");
    }
}
