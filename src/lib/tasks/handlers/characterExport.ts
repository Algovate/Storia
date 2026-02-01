/**
 * Character Export Task Handler
 *
 * Handles CHARACTER_EXPORT_EPISODE and CHARACTER_EXPORT_SERIES async tasks
 */

import path from 'path';
import fs from 'fs';
import prisma from '@/lib/infra/db';
import type { AsyncTask } from '@prisma/client';
import { AsyncTaskStatus } from '@prisma/client';
import { emitTaskUpdate, emitTaskComplete } from '@/lib/ws';
import { claimAsyncTask } from '@/lib/tasks/handlers/taskClaim';
import { exportEpisodeCharacters, exportSeriesCharacters } from '@/lib/characters/importExport';
import type { ExportTaskMetadata } from '@/lib/characters/importExport';
import { logger } from '@/lib/infra/logger';

/**
 * Handle character export task
 */
export async function handleCharacterExportTask(task: AsyncTask) {
  if (task.status !== AsyncTaskStatus.PENDING && task.status !== AsyncTaskStatus.RUNNING) {
    return null;
  }

  if (!(await claimAsyncTask(task))) {
    return null;
  }

  if (task.status === AsyncTaskStatus.PENDING) {
    await prisma.asyncTask.update({
      where: { id: task.id },
      data: { status: AsyncTaskStatus.RUNNING, progress: 0 },
    });
  }

  let metadata: ExportTaskMetadata;
  try {
    metadata = task.metadata ? JSON.parse(task.metadata) : {};
  } catch (error) {
    return await failTask(task, 'Invalid task metadata');
  }

  const { sourceType, sourceId, characterIds, format } = metadata;

  if (!sourceType || !sourceId) {
    return await failTask(task, 'Missing source information');
  }

  if (format !== 'zip') {
    return await failTask(task, `Unsupported format: ${format}`);
  }

  try {
    // Setup export directory
    const exportDir = path.join(process.cwd(), 'public', 'exports', 'characters');
    if (!fs.existsSync(exportDir)) {
      fs.mkdirSync(exportDir, { recursive: true });
    }

    // Generate output filename
    const timestamp = Date.now();
    const filename = `character_export_${sourceType}_${sourceId}_${timestamp}.zip`;
    const outputPath = path.join(exportDir, filename);

    // Progress callback
    const onProgress = (progress: number, message?: string) => {
      emitTaskUpdate({
        taskId: task.id,
        episodeId: task.episodeId,
        panelId: null,
        status: AsyncTaskStatus.RUNNING,
        progress: Math.min(95, progress),
      });
    };

    // Export characters
    if (sourceType === 'episode') {
      await exportEpisodeCharacters(sourceId, characterIds, outputPath, onProgress);
    } else if (sourceType === 'series') {
      await exportSeriesCharacters(sourceId, characterIds, outputPath, onProgress);
    } else {
      return await failTask(task, `Invalid source type: ${sourceType}`);
    }

    // Generate public URL
    const publicUrl = `/exports/characters/${filename}`;

    // Update task to succeeded
    await prisma.asyncTask.update({
      where: { id: task.id },
      data: {
        status: AsyncTaskStatus.SUCCEEDED,
        progress: 100,
        resultUrl: publicUrl,
        metadata: JSON.stringify({
          ...metadata,
          filename,
          characterCount: metadata.characterIds?.length || 0,
        }),
      },
    });

    emitTaskComplete({
      taskId: task.id,
      episodeId: task.episodeId,
      panelId: null,
      status: AsyncTaskStatus.SUCCEEDED,
      progress: 100,
      resultUrl: publicUrl,
    });

    return {
      taskId: task.id,
      status: AsyncTaskStatus.SUCCEEDED,
      updated: true,
    };
  } catch (error) {
    logger.error('[Character Export] Task failed', {
      taskId: task.id,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
    return await failTask(
      task,
      error instanceof Error ? error.message : 'Unknown error'
    );
  }
}

/**
 * Mark task as failed
 */
async function failTask(task: AsyncTask, errorMessage: string) {
  await prisma.asyncTask.update({
    where: { id: task.id },
    data: {
      status: AsyncTaskStatus.FAILED,
      error: errorMessage,
    },
  });

  emitTaskComplete({
    taskId: task.id,
    episodeId: task.episodeId,
    panelId: null,
    status: AsyncTaskStatus.FAILED,
    progress: 0,
    error: errorMessage,
  });

  return {
    taskId: task.id,
    status: AsyncTaskStatus.FAILED,
    error: errorMessage,
    updated: true,
  };
}
