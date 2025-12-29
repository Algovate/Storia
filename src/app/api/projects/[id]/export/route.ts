import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import * as fs from "node:fs";
import * as path from "node:path";
import {
  createPanelsZip,
  createAudioZip,
  createVideoZip,
  createCapCutZip,
  stitchVideo,
  generateWebtoonHtml,
  cleanupOldExports,
  sanitizeProjectName,
} from "@/lib/exportUtils";
import { type PanelData } from "@/types/project";
import {
  getProjectId,
  handleApiError,
  successResponse,
  notFoundResponse,
  badRequestResponse,
} from "@/lib/apiUtils";

// POST /api/projects/[id]/export - Export comic in specified format
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const projectId = await getProjectId(params);
    const body = await request.json();
    const { format = "webtoon", width = 1024, height = 1024 } = body;

    // Get project with panels (include sound design spec)
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: {
        story: true,
        panels: {
          where: { imageUrl: { not: null } },
          orderBy: { order: "asc" },
          select: {
            id: true,
            order: true,
            imageUrl: true,
            audioUrl: true,
            videoUrl: true,
            aiVideoUrl: true,
            dialogue: true,
            videoDuration: true,
            cameraMotion: true,
            transitionType: true,
            soundDesignSpec: true,
          },
        },
      },
    });

    if (!project) {
      return notFoundResponse("Project");
    }

    if (project.panels.length === 0) {
      return badRequestResponse("No panels to export");
    }

    // Setup export directory
    const exportsBaseDir = path.join(process.cwd(), "public", "exports");
    const exportDir = path.join(exportsBaseDir, projectId);
    if (!fs.existsSync(exportDir)) {
      fs.mkdirSync(exportDir, { recursive: true });
    }

    cleanupOldExports(exportsBaseDir);

    // Collect panel URLs
    const panelUrls = project.panels
      .map((p: { imageUrl?: string | null }) => p.imageUrl || null)
      .filter(Boolean) as string[];

    const safeProjectName = sanitizeProjectName(project.name);
    let exportUrl: string;
    let filename: string;

    switch (format) {
      case "webtoon":
        filename = `${safeProjectName}_webtoon.html`;
        const htmlContent = generateWebtoonHtml(
          project.name,
          panelUrls,
          project.panels as PanelData[]
        );
        fs.writeFileSync(path.join(exportDir, filename), htmlContent);
        exportUrl = `/exports/${projectId}/${filename}`;
        break;

      case "png":
        filename = `${safeProjectName}_panels.zip`;
        const zipPath = path.join(exportDir, filename);
        await createPanelsZip(
          panelUrls,
          zipPath,
          safeProjectName,
          project.panels as PanelData[],
          Number(width),
          Number(height),
          projectId,
          { description: project.description || project.story?.rawText || "", thumbnailUrl: project.thumbnailUrl }
        );
        exportUrl = `/exports/${projectId}/${filename}`;
        break;

      case "audio-zip":
        filename = `${safeProjectName}_audio.zip`;
        const audioZipPath = path.join(exportDir, filename);
        // Extract audio URLs with panel order for proper numbering
        const audioPanels = project.panels
          .filter((p) => p.audioUrl)
          .map((p) => ({ order: p.order, url: p.audioUrl as string }));

        if (audioPanels.length === 0) {
          return badRequestResponse("没有可导出的音频文件");
        }

        await createAudioZip(audioPanels, audioZipPath, safeProjectName);
        exportUrl = `/exports/${projectId}/${filename}`;
        break;

      case "video-zip":
        filename = `${safeProjectName}_videos.zip`;
        const videoZipPath = path.join(exportDir, filename);
        // Extract video URLs with panel order for proper numbering
        const videoPanels = project.panels
          .filter((p) => p.videoUrl)
          .map((p) => ({ order: p.order, url: p.videoUrl as string }));

        if (videoPanels.length === 0) {
          return badRequestResponse("没有可导出的视频文件");
        }

        await createVideoZip(videoPanels, videoZipPath, safeProjectName);
        exportUrl = `/exports/${projectId}/${filename}`;
        break;

      case "capcut":
        filename = `${safeProjectName}_capcut_draft.zip`;
        const capcutZipPath = path.join(exportDir, filename);
        await createCapCutZip(
          capcutZipPath,
          safeProjectName,
          project.panels as PanelData[],
          { width: Number(width), height: Number(height), fps: 30 }
        );
        exportUrl = `/exports/${projectId}/${filename}`;
        break;

      case "video-full":
        filename = `${safeProjectName}_full_movie.mp4`;
        const moviePath = path.join(exportDir, filename);
        // Extract video URLs in order with panel info
        const panelsWithVideo = project.panels.filter((p) => p.videoUrl);
        const movieUrls = panelsWithVideo.map((p) => p.videoUrl as string);

        if (movieUrls.length === 0) {
          return badRequestResponse("没有可拼接的视频文件");
        }

        // Stitch videos and get info about any downloaded remote videos
        const { downloadedVideos } = await stitchVideo(
          movieUrls,
          moviePath,
          projectId,
          panelsWithVideo as PanelData[]
        );

        // Update database with local paths for any downloaded videos
        for (const { panelId, localPath } of downloadedVideos) {
          try {
            await prisma.panel.update({
              where: { id: panelId },
              data: { videoUrl: localPath },
            });
            console.log(`[Export] Updated panel ${panelId} videoUrl to ${localPath}`);
          } catch (err) {
            console.error(`[Export] Failed to update panel ${panelId}:`, err);
          }
        }

        exportUrl = `/exports/${projectId}/${filename}`;
        break;

      default:
        return badRequestResponse("Unknown export format");
    }

    return successResponse({
      exportUrl,
      format,
      panelCount: project.panels.length,
      filename,
      message: "Export created successfully",
    });
  } catch (error) {
    return handleApiError(error, "export");
  }
}
