import prisma from "@/lib/infra/db";
import type { AsyncTask } from "@prisma/client";
import { AsyncTaskStatus } from "@prisma/client";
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
    stitchVideo,
} from "@/lib/export/utils";
import { emitTaskUpdate, emitTaskComplete } from "@/lib/ws";
import type { PanelData } from "@/types/episode";
import { claimAsyncTask } from "@/lib/tasks/handlers/taskClaim";
import {
    type ExportTaskMetadata,
    type ExportFormat,
    SUPPORTED_EXPORT_FORMATS,
    buildPanelWhereClause,
    getPublicExportUrl,
    setupExportDirectory,
    validateExportInput,
    MAX_FILE_SIZE_BYTES,
    parseAudioDirectorPlan,
    isExportReady,
    ExportErrors,
} from "@/lib/export/shared";

const SUPPORTED_FORMATS = new Set<ExportFormat>(SUPPORTED_EXPORT_FORMATS);

/**
 * Handle export task processing
 * Supports all export formats including video-full stitching
 * @param task AsyncTask with EXPORT_GENERATION type
 * @returns Task processing result or null if task cannot be processed
 */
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

    const format = (metadata.format || "webtoon") as ExportFormat;
    const width = Number(metadata.width || 1024);
    const height = Number(metadata.height || 1024);
    const panelIds = metadata.panelIds;

    // Validate input
    const validation = validateExportInput(format, width, height, panelIds);
    if (!validation.valid) {
        return await failTask(task, validation.error || ExportErrors.VALIDATION_FAILED, format);
    }

    if (!SUPPORTED_FORMATS.has(format)) {
        return await failTask(task, `${ExportErrors.INVALID_FORMAT}: ${format}`, format);
    }

    try {
        emitTaskUpdate({
            taskId: task.id,
            episodeId: task.episodeId,
            panelId: null,
            status: AsyncTaskStatus.RUNNING,
            progress: 10,
        });

        // Build panel where clause based on format and panelIds
        const panelWhere = buildPanelWhereClause(format, panelIds);

        const episode = await prisma.episode.findUnique({
            where: { id: task.episodeId },
            select: {
                id: true,
                name: true,
                description: true,
                thumbnailUrl: true,
                audioDirectorPlan: true,
                bgmConfig: true,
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
            throw new Error(ExportErrors.EPISODE_NOT_FOUND);
        }

        // Validate export readiness (check for panels or specialized requirements like CapCut audio plan)
        const hasAudioPlan = !!(episode.audioDirectorPlan && episode.audioDirectorPlan !== '{}');

        if (!isExportReady(format, episode.panels.length, hasAudioPlan)) {
            throw new Error(ExportErrors.NO_PANELS);
        }

        // Setup export directory
        const { exportsBaseDir, exportDir, exportsStoragePath } = setupExportDirectory(task.episodeId);

        // Cleanup old exports (might delete current exportDir if it's old)
        cleanupOldExports(exportsBaseDir);

        // Ensure exportDir exists (in case cleanup deleted it)
        if (!fs.existsSync(exportDir)) {
            fs.mkdirSync(exportDir, { recursive: true });
        }

        emitTaskUpdate({
            taskId: task.id,
            episodeId: task.episodeId,
            panelId: null,
            status: AsyncTaskStatus.RUNNING,
            progress: 30,
        });

        const safeEpisodeName = sanitizeEpisodeName(episode.name);

        // Helper to create progress callback that maps ZIP progress to overall task progress
        const createProgressCallback = (startProgress: number, endProgress: number) => {
            return (zipProgress: number) => {
                const mappedProgress = startProgress + Math.floor(zipProgress * (endProgress - startProgress) / 100);
                emitTaskUpdate({
                    taskId: task.id,
                    episodeId: task.episodeId,
                    panelId: null,
                    status: AsyncTaskStatus.RUNNING,
                    progress: mappedProgress,
                });
            };
        };

        let exportUrl: string;
        let filename: string;

        switch (format) {
            case "webtoon": {
                filename = `${safeEpisodeName}_webtoon.html`;
                const panelUrls = episode.panels
                    .map((p) => p.imageUrl || null)
                    .filter(Boolean) as string[];
                const htmlContent = generateWebtoonHtml(
                    episode.name,
                    panelUrls,
                    episode.panels as PanelData[]
                );
                fs.writeFileSync(path.join(exportDir, filename), htmlContent);
                exportUrl = getPublicExportUrl(exportsStoragePath, task.episodeId, filename);
                break;
            }

            case "png": {
                filename = `${safeEpisodeName}_panels.zip`;
                const zipPath = path.join(exportDir, filename);
                const panelUrls = episode.panels
                    .map((p) => p.imageUrl || null)
                    .filter(Boolean) as string[];
                await createPanelsZip(
                    panelUrls,
                    zipPath,
                    safeEpisodeName,
                    episode.panels as PanelData[],
                    width,
                    height,
                    task.episodeId,
                    { description: episode.description || episode.story?.rawText || "", thumbnailUrl: episode.thumbnailUrl },
                    createProgressCallback(30, 90)
                );
                exportUrl = getPublicExportUrl(exportsStoragePath, task.episodeId, filename);
                break;
            }

            case "audio-zip": {
                filename = `${safeEpisodeName}_audio.zip`;
                const audioZipPath = path.join(exportDir, filename);
                const audioPanels = episode.panels
                    .filter((p) => p.audioUrl)
                    .map((p) => ({ order: p.order, url: p.audioUrl as string }));

                if (audioPanels.length === 0) {
                    throw new Error(ExportErrors.NO_AUDIO);
                }

                await createAudioZip(
                    audioPanels,
                    audioZipPath,
                    safeEpisodeName,
                    createProgressCallback(30, 90)
                );
                exportUrl = getPublicExportUrl(exportsStoragePath, task.episodeId, filename);
                break;
            }

            case "video-zip": {
                filename = `${safeEpisodeName}_videos.zip`;
                const videoZipPath = path.join(exportDir, filename);
                const videoPanels = episode.panels
                    .filter((p) => p.videoUrl)
                    .map((p) => ({ order: p.order, url: p.videoUrl as string }));

                if (videoPanels.length === 0) {
                    throw new Error(ExportErrors.NO_VIDEOS);
                }

                await createVideoZip(
                    videoPanels,
                    videoZipPath,
                    safeEpisodeName,
                    createProgressCallback(30, 90)
                );
                exportUrl = getPublicExportUrl(exportsStoragePath, task.episodeId, filename);
                break;
            }

            case "capcut": {
                // Parse audio data from episode-level JSON fields
                const audioDirectorPlan = parseAudioDirectorPlan(episode.audioDirectorPlan);
                let bgmConfig = null;

                if (episode.bgmConfig) {
                    try {
                        bgmConfig = JSON.parse(episode.bgmConfig);
                    } catch (e) {
                        console.error('[CapCut Export] Failed to parse bgmConfig:', e);
                    }
                }

                filename = `${safeEpisodeName}_capcut.zip`;
                const capcutZipPath = path.join(exportDir, filename);
                await createCapCutZip(
                    capcutZipPath,
                    safeEpisodeName,
                    episode.panels as PanelData[],
                    { width, height, fps: 30, audioDirectorPlan, bgmConfig }
                );
                exportUrl = getPublicExportUrl(exportsStoragePath, task.episodeId, filename);
                break;
            }

            case "video-full": {
                // Extract video URLs in order with panel info
                const panelsWithVideo = episode.panels.filter((p) => p.videoUrl || p.aiVideoUrl);
                const movieUrls = panelsWithVideo.map((p) => (p.videoUrl ?? p.aiVideoUrl) as string);

                if (movieUrls.length === 0) {
                    throw new Error(ExportErrors.NO_VIDEOS);
                }

                filename = `${safeEpisodeName}_full_movie.mp4`;
                const moviePath = path.join(exportDir, filename);

                // Update progress: starting video stitching
                emitTaskUpdate({
                    taskId: task.id,
                    episodeId: task.episodeId,
                    panelId: null,
                    status: AsyncTaskStatus.RUNNING,
                    progress: 20,
                });

                // Stitch videos with progress updates
                const { downloadedVideos } = await stitchVideo(
                    movieUrls,
                    moviePath,
                    task.episodeId,
                    panelsWithVideo as PanelData[],
                    async (progress) => {
                        // Map stitch progress (0-100) to overall task progress (20-85)
                        const mappedProgress = 20 + Math.floor(progress * 0.65);
                        await prisma.asyncTask.update({
                            where: { id: task.id },
                            data: { progress: mappedProgress },
                        });
                        emitTaskUpdate({
                            taskId: task.id,
                            episodeId: task.episodeId,
                            panelId: null,
                            status: AsyncTaskStatus.RUNNING,
                            progress: mappedProgress,
                        });
                    }
                );

                // Update database with public URLs for any downloaded videos
                for (const { panelId, publicPath } of downloadedVideos) {
                    try {
                        await prisma.panel.update({
                            where: { id: panelId },
                            data: { videoUrl: publicPath },
                        });
                    } catch (err) {
                        console.error(`[Export] Failed to update panel ${panelId}:`, err);
                    }
                }

                exportUrl = getPublicExportUrl(exportsStoragePath, task.episodeId, filename);

                // Update episode with full movie URL
                await prisma.episode.update({
                    where: { id: task.episodeId },
                    data: { fullMovieUrl: exportUrl },
                });

                emitTaskUpdate({
                    taskId: task.id,
                    episodeId: task.episodeId,
                    panelId: null,
                    status: AsyncTaskStatus.RUNNING,
                    progress: 90,
                });
                break;
            }

            case "video-assets": {
                const jsonOnly = Boolean(metadata.jsonOnly);
                filename = jsonOnly
                    ? `${safeEpisodeName}_video_assets.json`
                    : `${safeEpisodeName}_video_assets.zip`;
                const zipPath = path.join(exportDir, filename);

                // Import dynamically to avoid circular dependencies if any (though unlikely here)
                const { createVideoAssetsZip } = await import("@/lib/export/videoAssetsExporter");

                await createVideoAssetsZip(
                    task.episodeId,
                    zipPath,
                    {
                        mode: metadata.mode as any,
                        jsonOnly,
                        panelIds: metadata.panelIds
                    }
                );

                exportUrl = getPublicExportUrl(exportsStoragePath, task.episodeId, filename);
                break;
            }

            default:
                throw new Error(`${ExportErrors.INVALID_FORMAT}: ${format}`);
        }

        return await succeedTask(task, exportUrl, format);
    } catch (error) {
        return await handleExportError(task, error, format);
    }
}

/**
 * Handle export task error and update task status
 * @param task AsyncTask
 * @param error Error object
 * @param format Export format
 * @returns Task processing result
 */
async function handleExportError(
    task: AsyncTask,
    error: unknown,
    format: ExportFormat
): Promise<{ taskId: string; status: AsyncTaskStatus; updated: boolean; error: string }> {
    const errorMsg = error instanceof Error ? error.message : ExportErrors.UNKNOWN_ERROR;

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

/**
 * Helper to fail task with error message
 * @param task AsyncTask
 * @param errorMsg Error message
 * @param format Export format
 * @returns Task processing result
 */
async function failTask(
    task: AsyncTask,
    errorMsg: string,
    format: ExportFormat
): Promise<{ taskId: string; status: AsyncTaskStatus; updated: boolean; error: string }> {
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
        metadata: { format },
    });
    return { taskId: task.id, status: AsyncTaskStatus.FAILED, updated: true, error: errorMsg };
}

/**
 * Helper to mark task as succeeded
 * @param task AsyncTask
 * @param exportUrl Result URL
 * @param format Export format
 * @returns Task processing result
 */
async function succeedTask(
    task: AsyncTask,
    exportUrl: string,
    format: ExportFormat
): Promise<{ taskId: string; status: AsyncTaskStatus; updated: boolean }> {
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
}
