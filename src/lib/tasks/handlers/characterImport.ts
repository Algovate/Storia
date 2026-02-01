/**
 * Character Import Task Handler
 *
 * Handles CHARACTER_IMPORT_EPISODE and CHARACTER_IMPORT_SERIES async tasks
 */

import fs from 'fs';
import prisma from '@/lib/infra/db';
import type { AsyncTask } from '@prisma/client';
import { AsyncTaskStatus } from '@prisma/client';
import { emitTaskUpdate, emitTaskComplete } from '@/lib/ws';
import { claimAsyncTask } from '@/lib/tasks/handlers/taskClaim';
import {
  importCharactersToEpisode,
  importCharactersToSeries,
} from '@/lib/characters/importExport';
import type { ImportTaskMetadata } from '@/lib/characters/importExport';
import { logger } from '@/lib/infra/logger';

/**
 * Handle character import task
 */
export async function handleCharacterImportTask(task: AsyncTask) {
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

  let metadata: ImportTaskMetadata;
  try {
    metadata = task.metadata ? JSON.parse(task.metadata) : {};
  } catch (error) {
    return await failTask(task, 'Invalid task metadata');
  }

  const { targetType, targetId, zipFilePath, conflictResolution } = metadata;

  if (!targetType || !targetId) {
    return await failTask(task, 'Missing target information');
  }

  if (!zipFilePath || !fs.existsSync(zipFilePath)) {
    return await failTask(task, 'ZIP file not found');
  }

  try {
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

    // Import characters
    let results;
    if (targetType === 'episode') {
      results = await importCharactersToEpisode(
        targetId,
        zipFilePath,
        conflictResolution,
        onProgress
      );
    } else if (targetType === 'series') {
      results = await importCharactersToSeries(
        targetId,
        zipFilePath,
        conflictResolution,
        onProgress
      );
    } else {
      return await failTask(task, `Invalid target type: ${targetType}`);
    }

    // Clean up ZIP file
    try {
      if (fs.existsSync(zipFilePath)) {
        fs.unlinkSync(zipFilePath);
      }
    } catch (cleanupError) {
      logger.warn('[Character Import] Failed to cleanup ZIP file', {
        zipFilePath,
        error: cleanupError instanceof Error ? cleanupError.message : 'Unknown error',
      });
    }

    // Determine task status based on results
    const hasErrors = results.errors.length > 0;
    const hasImported = results.imported.length > 0;

    if (!hasImported && hasErrors) {
      // All imports failed
      return await failTask(task, results.message);
    }

    // Update task to succeeded (even with partial success)
    await prisma.asyncTask.update({
      where: { id: task.id },
      data: {
        status: AsyncTaskStatus.SUCCEEDED,
        progress: 100,
        metadata: JSON.stringify({
          ...metadata,
          results,
        }),
      },
    });

    emitTaskComplete({
      taskId: task.id,
      episodeId: task.episodeId,
      panelId: null,
      status: AsyncTaskStatus.SUCCEEDED,
      progress: 100,
    });

    return {
      taskId: task.id,
      status: AsyncTaskStatus.SUCCEEDED,
      updated: true,
    };
  } catch (error) {
    logger.error('[Character Import] Task failed', {
      taskId: task.id,
      error: error instanceof Error ? error.message : 'Unknown error',
    });

    // Clean up ZIP file on error
    try {
      if (fs.existsSync(zipFilePath)) {
        fs.unlinkSync(zipFilePath);
      }
    } catch (cleanupError) {
      logger.warn('[Character Import] Failed to cleanup ZIP file', {
        zipFilePath,
        error: cleanupError instanceof Error ? cleanupError.message : 'Unknown error',
      });
    }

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
