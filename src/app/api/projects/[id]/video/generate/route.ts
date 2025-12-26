import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { generatePanelVideo } from "@/lib/video";
import { getProjectId, handleApiError, successResponse, notFoundResponse, badRequestResponse } from "@/lib/apiUtils";
import { z } from "zod";
import path from "path";

const generateVideoSchema = z.object({
    panelId: z.string(),
});

// POST /api/projects/[id]/video/generate
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const projectId = await getProjectId(params);
        const body = await request.json();
        const { panelId } = generateVideoSchema.parse(body);

        // Fetch panel with video config
        const panel = await prisma.panel.findUnique({
            where: { id: panelId },
        });

        if (!panel) {
            return notFoundResponse("Panel");
        }

        // Use cleanImageUrl (without subtitles) -> imageUrl -> comicImageUrl as fallback
        // For video, we want clean images since subtitles will be in separate SRT file
        const imageUrl = panel.cleanImageUrl || panel.imageUrl || panel.comicImageUrl;
        if (!imageUrl) {
            return badRequestResponse("Panel has no image generated");
        }

        // Get video config from panel (saved from UI) or use defaults
        const duration = panel.videoDuration || 5;
        // Note: cameraMotion, transitionType, and bgmMood are saved but not yet used in video generation
        // They are available for future enhancements

        const filename = `video_${panelId}_${Date.now()}.mp4`;
        const outputDir = path.join("public", "video", projectId);

        // Call Video Service
        const videoUrl = await generatePanelVideo({
            imageUrl,
            audioUrl: panel.audioUrl || undefined,
            duration,
            outputFilename: filename,
            outputDir
        });

        // Update Panel with video URL (config already saved when user changes it)
        await prisma.panel.update({
            where: { id: panelId },
            data: {
                videoUrl
            }
        });

        return successResponse({
            videoUrl,
            message: "Video generated successfully"
        });

    } catch (error) {
        return handleApiError(error, "generate video");
    }
}
