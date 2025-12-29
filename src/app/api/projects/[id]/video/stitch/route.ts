import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import path from "path";
import fs from "fs";
import { stitchVideo, sanitizeProjectName } from "@/lib/exportUtils";
import { getProjectId, handleApiError, successResponse, notFoundResponse, badRequestResponse } from "@/lib/apiUtils";

// POST /api/projects/[id]/video/stitch - Generate full movie from all panel videos
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const projectId = await getProjectId(params);

        // Fetch project with panels (include dialogue for subtitles)
        const project = await prisma.project.findUnique({
            where: { id: projectId },
            include: {
                panels: {
                    where: { videoUrl: { not: null } },
                    orderBy: { order: "asc" },
                    select: {
                        id: true,
                        order: true,
                        videoUrl: true,
                        dialogue: true,
                        narration: true,
                        soundDesignSpec: true,
                        videoDuration: true,
                        audioUrl: true,
                    },
                },
            },
        });

        if (!project) {
            return notFoundResponse("Project");
        }

        const panelsWithVideo = project.panels.filter(p => p.videoUrl);
        const videoUrls = panelsWithVideo.map(p => p.videoUrl).filter(Boolean) as string[];

        if (videoUrls.length === 0) {
            return badRequestResponse("没有可拼接的视频文件");
        }

        // Setup output directory
        const outputDir = path.join(process.cwd(), "public", "video", projectId);
        if (!fs.existsSync(outputDir)) {
            fs.mkdirSync(outputDir, { recursive: true });
        }

        const safeProjectName = sanitizeProjectName(project.name);
        const videoFilename = `${safeProjectName}_full_movie.mp4`;
        const srtFilename = `${safeProjectName}_subtitles.srt`;
        const outputPath = path.join(outputDir, videoFilename);
        const srtPath = path.join(outputDir, srtFilename);

        // Delete old movie if exists
        if (project.fullMovieUrl) {
            const oldPath = path.join(process.cwd(), "public", project.fullMovieUrl);
            if (fs.existsSync(oldPath)) {
                try {
                    fs.unlinkSync(oldPath);
                } catch {
                    console.warn("Failed to delete old movie file");
                }
            }
        }

        // Stitch videos with audio mixing
        await stitchVideo(videoUrls, outputPath, projectId, project.panels);

        // Generate SRT subtitle file
        const videoDuration = 5; // Default duration per panel in seconds
        let srtContent = "";
        let currentTime = 0;
        let subtitleIndex = 1;

        for (const panel of panelsWithVideo) {
            const text = panel.dialogue || panel.narration;
            if (text) {
                const startTime = formatSrtTime(currentTime);
                const endTime = formatSrtTime(currentTime + videoDuration);
                srtContent += `${subtitleIndex}\n`;
                srtContent += `${startTime} --> ${endTime}\n`;
                srtContent += `${text}\n\n`;
                subtitleIndex++;
            }
            currentTime += videoDuration;
        }

        // Save SRT file
        if (srtContent) {
            fs.writeFileSync(srtPath, srtContent, "utf-8");
        }

        const fullMovieUrl = `/video/${projectId}/${videoFilename}`;
        const subtitleUrl = srtContent ? `/video/${projectId}/${srtFilename}` : null;

        // Update project with full movie URL
        await prisma.project.update({
            where: { id: projectId },
            data: { fullMovieUrl },
        });

        return successResponse({
            fullMovieUrl,
            subtitleUrl,
            videoCount: videoUrls.length,
            message: "完整影片生成成功",
        });

    } catch (error) {
        return handleApiError(error, "stitch video");
    }
}

// Format seconds to SRT timestamp: 00:00:00,000
function formatSrtTime(seconds: number): string {
    const hours = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.round((seconds % 1) * 1000);
    return `${pad2(hours)}:${pad2(mins)}:${pad2(secs)},${String(ms).padStart(3, "0")}`;
}

function pad2(num: number): string {
    return String(num).padStart(2, "0");
}

// GET /api/projects/[id]/video/stitch - Get full movie status
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const projectId = await getProjectId(params);

        const project = await prisma.project.findUnique({
            where: { id: projectId },
            select: {
                fullMovieUrl: true,
                panels: {
                    select: { videoUrl: true },
                    orderBy: { order: "asc" },
                },
            },
        });

        if (!project) {
            return notFoundResponse("Project");
        }

        const totalPanels = project.panels.length;
        const panelsWithVideo = project.panels.filter(p => p.videoUrl).length;

        return successResponse({
            fullMovieUrl: project.fullMovieUrl,
            totalPanels,
            panelsWithVideo,
            ready: panelsWithVideo > 0 && project.fullMovieUrl !== null,
        });

    } catch (error) {
        return handleApiError(error, "get movie status");
    }
}
