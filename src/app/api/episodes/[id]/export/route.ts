import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import * as fs from "node:fs";
import * as path from "node:path";
import { AsyncTaskType } from "@prisma/client";
import {
  stitchVideo,
  cleanupOldExports,
  sanitizeEpisodeName,
} from "@/lib/export/utils";
import { type PanelData } from "@/types/episode";
import {
  getEpisodeId,
  handleApiError,
  successResponse,
  notFoundResponse,
  badRequestResponse,
} from "@/lib/api/utils";
import { emitTaskUpdate, emitTaskComplete } from "@/lib/ws";

// POST /api/episodes/[id]/export - Export comic in specified format
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const episodeId = await getEpisodeId(params);
    const body = await request.json();
    const { format = "webtoon", width = 1024, height = 1024, panelIds } = body;

    let panelWhere: any = format === "video-full"
      ? {
        OR: [
          { imageUrl: { not: null } },
          { videoUrl: { not: null } },
          { aiVideoUrl: { not: null } },
        ],
      }
      : { imageUrl: { not: null } };

    if (panelIds && Array.isArray(panelIds) && panelIds.length > 0) {
      panelWhere = {
        AND: [
          panelWhere,
          { id: { in: panelIds } }
        ]
      };
    }

    // Get episode with panels (include sound design spec)
    const episode = await prisma.episode.findUnique({
      where: { id: episodeId },
      include: {
        story: true,
        panels: {
          where: panelWhere,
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

    if (!episode) {
      return notFoundResponse("Episode");
    }

    if (episode.panels.length === 0) {
      return badRequestResponse("No panels to export");
    }

    if (!["webtoon", "png", "audio-zip", "video-zip", "capcut", "video-full"].includes(format)) {
      return badRequestResponse("Unknown export format");
    }

    if (format !== "video-full") {
      const task = await prisma.asyncTask.create({
        data: {
          episodeId,
          type: AsyncTaskType.EXPORT_GENERATION,
          status: "PENDING",
          metadata: JSON.stringify({
            format,
            width: Number(width),
            height: Number(height),
            panelIds,
          }),
        },
      });

      return successResponse({
        taskId: task.id,
        async: true,
        message: "Export task queued",
        format,
      }, 202);
    }

    // Setup export directory (video-full)
    const { getStorageExportsPath } = await import("@/lib/config/server");
    const exportsStoragePath = getStorageExportsPath();
    const exportsBaseDir = path.join(process.cwd(), exportsStoragePath);
    const exportDir = path.join(exportsBaseDir, episodeId);
    if (!fs.existsSync(exportDir)) {
      fs.mkdirSync(exportDir, { recursive: true });
    }

    cleanupOldExports(exportsBaseDir);

    switch (format) {
      case "video-full": {
        // Extract video URLs in order with panel info
        const panelsWithVideo = episode.panels.filter((p) => p.videoUrl || p.aiVideoUrl);
        const movieUrls = panelsWithVideo.map((p) => (p.videoUrl ?? p.aiVideoUrl) as string);

        if (movieUrls.length === 0) {
          return badRequestResponse("没有可拼接的视频文件");
        }

        // Create async task for tracking
        const task = await prisma.asyncTask.create({
          data: {
            episodeId,
            type: "VIDEO_STITCH",
            status: "RUNNING",
            progress: 0,
            metadata: JSON.stringify({
              videoCount: movieUrls.length,
              episodeName: episode.name,
            }),
          },
        });

        // Process in background (non-blocking)
        (async () => {
          try {
            const safeEpisodeNameAsync = sanitizeEpisodeName(episode.name);
            const filenameAsync = `${safeEpisodeNameAsync}_full_movie.mp4`;
            const moviePathAsync = path.join(exportDir, filenameAsync);

            // Update progress: starting
            await prisma.asyncTask.update({
              where: { id: task.id },
              data: { progress: 10 },
            });
            emitTaskUpdate({
              taskId: task.id,
              episodeId,
              panelId: null,
              status: "RUNNING",
              progress: 10,
            });

            // Stitch videos with progress updates
            const { downloadedVideos } = await stitchVideo(
              movieUrls,
              moviePathAsync,
              episodeId,
              panelsWithVideo as PanelData[],
              async (progress) => {
                // Map stitch progress (0-100) to overall task progress (10-80)
                const mappedProgress = 10 + Math.floor(progress * 0.7);
                await prisma.asyncTask.update({
                  where: { id: task.id },
                  data: { progress: mappedProgress },
                });
                emitTaskUpdate({
                  taskId: task.id,
                  episodeId,
                  panelId: null,
                  status: "RUNNING",
                  progress: mappedProgress,
                });
              }
            );

            // Update progress: video stitched
            await prisma.asyncTask.update({
              where: { id: task.id },
              data: { progress: 80 },
            });
            emitTaskUpdate({
              taskId: task.id,
              episodeId,
              panelId: null,
              status: "RUNNING",
              progress: 80,
            });

            // Update database with public URLs (not local paths) for any downloaded videos
            for (const { panelId, localPath, publicPath } of downloadedVideos) {
              try {
                await prisma.panel.update({
                  where: { id: panelId },
                  data: { videoUrl: publicPath },
                });
              } catch (err) {
                console.error(`[Export] Failed to update panel ${panelId}:`, err);
              }
            }

            // Calculate public URL path (remove 'public/' prefix from storage path)
            const publicExportsPath = exportsStoragePath.replace(/^public\/?/, '');
            const exportUrlAsync = `/${publicExportsPath}/${episodeId}/${filenameAsync}`;

            // Update episode with full movie URL
            await prisma.episode.update({
              where: { id: episodeId },
              data: { fullMovieUrl: exportUrlAsync },
            });

            // Mark task as complete
            await prisma.asyncTask.update({
              where: { id: task.id },
              data: {
                status: "SUCCEEDED",
                progress: 100,
                resultUrl: exportUrlAsync,
              },
            });

            // Notify frontend of completion
            emitTaskComplete({
              taskId: task.id,
              episodeId,
              panelId: null,
              status: "SUCCEEDED",
              resultUrl: exportUrlAsync,
            });

            console.log(`[Export] Video stitch completed: ${exportUrlAsync}`);
          } catch (err) {
            console.error("[Export] Video stitch failed:", err);
            const errorMessage = err instanceof Error ? err.message : "Unknown error";
            await prisma.asyncTask.update({
              where: { id: task.id },
              data: {
                status: "FAILED",
                error: errorMessage,
              },
            });

            // Notify frontend of failure
            emitTaskComplete({
              taskId: task.id,
              episodeId,
              panelId: null,
              status: "FAILED",
              error: errorMessage,
            });
          }
        })();

        // Return immediately with task info
        return successResponse({
          taskId: task.id,
          format,
          videoCount: movieUrls.length,
          message: "视频合成任务已开始，请在任务队列中查看进度",
          async: true,
        });
      }

      default:
        return badRequestResponse("Unknown export format");
    }
  } catch (error) {
    return handleApiError(error, "export");
  }
}
