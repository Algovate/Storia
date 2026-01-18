import prisma from "@/lib/infra/db";
import { AsyncTask, AsyncTaskStatus } from "@prisma/client";
import * as fs from "node:fs";
import * as path from "node:path";
import {
    createPanelsZip,
    createAudioZip,
    createVideoZip,
    createCapCutZip,
    cleanupOldExports,
    sanitizeEpisodeName,
    generateWebtoonHtml,
} from "@/lib/export/utils";
import { emitTaskUpdate, emitTaskComplete } from "@/lib/ws";
import type { PanelData } from "@/types/episode";
import { claimAsyncTask } from "@/lib/tasks/handlers/taskClaim";
import { getStorageExportsPath } from "@/lib/config/server";

interface ExportTaskMetadata {
    format?: string;
    width?: number;
    height?: number;
}

const SUPPORTED_FORMATS = new Set(["webtoon", "png", "audio-zip", "video-zip", "capcut"]);

export async function handleExportTask(task: AsyncTask) {
    if (task.status !== AsyncTaskStatus.PENDING && task.status !== AsyncTaskStatus.RUNNING) {
        return null;
    }
    if (!(await claimAsyncTask(task))) return null;

    if (task.status === AsyncTaskStatus.PENDING) {
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: AsyncTaskStatus.RUNNING, progress: 0 },
        });
    }

    let metadata: ExportTaskMetadata = {};
    try {
        metadata = task.metadata ? JSON.parse(task.metadata) : {};
    } catch {
        metadata = {};
    }

    const format = metadata.format || "webtoon";
    const width = Number(metadata.width || 1024);
    const height = Number(metadata.height || 1024);

    if (!SUPPORTED_FORMATS.has(format)) {
        const errorMsg = `Unsupported export format: ${format}`;
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: AsyncTaskStatus.FAILED, error: errorMsg, progress: 100 },
        });
        emitTaskComplete({
            taskId: task.id,
            episodeId: task.episodeId,
            panelId: null,
            status: AsyncTaskStatus.FAILED,
            error: errorMsg,
            progress: 100,
        });
        return { taskId: task.id, status: AsyncTaskStatus.FAILED, updated: true, error: errorMsg };
    }

    try {
        emitTaskUpdate({
            taskId: task.id,
            episodeId: task.episodeId,
            panelId: null,
            status: AsyncTaskStatus.RUNNING,
            progress: 10,
        });

        const episode = await prisma.episode.findUnique({
            where: { id: task.episodeId },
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

        if (!episode) {
            throw new Error("Episode not found");
        }

        if (episode.panels.length === 0) {
            throw new Error("No panels to export");
        }

        const exportsStoragePath = getStorageExportsPath();
        const exportsBaseDir = path.join(process.cwd(), exportsStoragePath);
        const exportDir = path.join(exportsBaseDir, task.episodeId);
        if (!fs.existsSync(exportDir)) {
            fs.mkdirSync(exportDir, { recursive: true });
        }

        cleanupOldExports(exportsBaseDir);

        emitTaskUpdate({
            taskId: task.id,
            episodeId: task.episodeId,
            panelId: null,
            status: AsyncTaskStatus.RUNNING,
            progress: 30,
        });

        const panelUrls = episode.panels
            .map((p: { imageUrl?: string | null }) => p.imageUrl || null)
            .filter(Boolean) as string[];

        const safeEpisodeName = sanitizeEpisodeName(episode.name);
        
        // Calculate public URL path (remove 'public/' prefix from storage path)
        const publicExportsPath = exportsStoragePath.replace(/^public\/?/, '');
        
        let exportUrl: string;
        let filename: string;

        switch (format) {
            case "webtoon": {
                filename = `${safeEpisodeName}_webtoon.html`;
                const htmlContent = generateWebtoonHtml(
                    episode.name,
                    panelUrls,
                    episode.panels as PanelData[]
                );
                fs.writeFileSync(path.join(exportDir, filename), htmlContent);
                exportUrl = `/${publicExportsPath}/${task.episodeId}/${filename}`;
                break;
            }

            case "png": {
                filename = `${safeEpisodeName}_panels.zip`;
                const zipPath = path.join(exportDir, filename);
                await createPanelsZip(
                    panelUrls,
                    zipPath,
                    safeEpisodeName,
                    episode.panels as PanelData[],
                    width,
                    height,
                    task.episodeId,
                    { description: episode.description || episode.story?.rawText || "", thumbnailUrl: episode.thumbnailUrl }
                );
                exportUrl = `/${publicExportsPath}/${task.episodeId}/${filename}`;
                break;
            }

            case "audio-zip": {
                filename = `${safeEpisodeName}_audio.zip`;
                const audioZipPath = path.join(exportDir, filename);
                const audioPanels = episode.panels
                    .filter((p) => p.audioUrl)
                    .map((p) => ({ order: p.order, url: p.audioUrl as string }));

                if (audioPanels.length === 0) {
                    throw new Error("没有可导出的音频文件");
                }

                await createAudioZip(audioPanels, audioZipPath, safeEpisodeName);
                exportUrl = `/${publicExportsPath}/${task.episodeId}/${filename}`;
                break;
            }

            case "video-zip": {
                filename = `${safeEpisodeName}_videos.zip`;
                const videoZipPath = path.join(exportDir, filename);
                const videoPanels = episode.panels
                    .filter((p) => p.videoUrl)
                    .map((p) => ({ order: p.order, url: p.videoUrl as string }));

                if (videoPanels.length === 0) {
                    throw new Error("没有可导出的视频文件");
                }

                await createVideoZip(videoPanels, videoZipPath, safeEpisodeName);
                exportUrl = `/${publicExportsPath}/${task.episodeId}/${filename}`;
                break;
            }

            case "capcut": {
                filename = `${safeEpisodeName}_capcut_draft.zip`;
                const capcutZipPath = path.join(exportDir, filename);
                await createCapCutZip(
                    capcutZipPath,
                    safeEpisodeName,
                    episode.panels as PanelData[],
                    { width, height, fps: 30 }
                );
                exportUrl = `/${publicExportsPath}/${task.episodeId}/${filename}`;
                break;
            }

            default:
                throw new Error("Unknown export format");
        }

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: AsyncTaskStatus.SUCCEEDED,
                progress: 100,
                resultUrl: exportUrl,
            },
        });

        emitTaskComplete({
            taskId: task.id,
            episodeId: task.episodeId,
            panelId: null,
            status: AsyncTaskStatus.SUCCEEDED,
            progress: 100,
            resultUrl: exportUrl,
            metadata: { format },
        });

        return { taskId: task.id, status: AsyncTaskStatus.SUCCEEDED, updated: true };
    } catch (error) {
        const errorMsg = error instanceof Error ? error.message : "Unknown error";

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: AsyncTaskStatus.FAILED,
                error: errorMsg,
                progress: 100,
            },
        });

        emitTaskComplete({
            taskId: task.id,
            episodeId: task.episodeId,
            panelId: null,
            status: AsyncTaskStatus.FAILED,
            error: errorMsg,
            progress: 100,
            metadata: { format },
        });

        return { taskId: task.id, status: AsyncTaskStatus.FAILED, updated: true, error: errorMsg };
    }
}
