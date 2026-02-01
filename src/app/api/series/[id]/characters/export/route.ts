/**
 * Series Character Export API
 *
 * POST /api/series/[id]/characters/export
 * Export series characters to ZIP file
 */

import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/infra/db';
import { requireSeriesOwnership } from '@/lib/auth/utils';
import { AsyncTaskType, AsyncTaskStatus } from '@prisma/client';
import type { ExportTaskMetadata } from '@/lib/characters/importExport';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: seriesId } = await params;

    // Check series ownership
    const authResult = await requireSeriesOwnership(seriesId);
    if (authResult instanceof NextResponse) {
      return authResult;
    }

    // Parse request body
    const body = await request.json();
    const { characterIds, format = 'zip' } = body;

    // Validate format
    if (format !== 'zip') {
      return NextResponse.json(
        { error: 'Only ZIP format is supported' },
        { status: 400 }
      );
    }

    // Validate series exists
    const series = await prisma.series.findUnique({
      where: { id: seriesId },
      select: { id: true, name: true },
    });

    if (!series) {
      return NextResponse.json({ error: 'Series not found' }, { status: 404 });
    }

    // Validate characters exist if specific IDs provided
    if (characterIds && Array.isArray(characterIds) && characterIds.length > 0) {
      const characters = await prisma.seriesCharacter.findMany({
        where: {
          seriesId,
          id: { in: characterIds },
        },
        select: { id: true },
      });

      if (characters.length !== characterIds.length) {
        return NextResponse.json(
          { error: 'Some character IDs are invalid' },
          { status: 400 }
        );
      }
    }

    // Count characters to export
    const characterCount = await prisma.seriesCharacter.count({
      where: {
        seriesId,
        ...(characterIds && characterIds.length > 0 ? { id: { in: characterIds } } : {}),
      },
    });

    if (characterCount === 0) {
      return NextResponse.json(
        { error: 'No characters found to export' },
        { status: 400 }
      );
    }

    // Create async task
    // Note: Series tasks use a dummy episodeId (series ID) for task tracking
    const metadata: ExportTaskMetadata = {
      sourceType: 'series',
      sourceId: seriesId,
      characterIds: characterIds && characterIds.length > 0 ? characterIds : undefined,
      format: 'zip',
    };

    const task = await prisma.asyncTask.create({
      data: {
        episodeId: seriesId, // Use series ID as episodeId for task tracking
        type: AsyncTaskType.CHARACTER_EXPORT_SERIES,
        status: AsyncTaskStatus.PENDING,
        metadata: JSON.stringify(metadata),
        progress: 0,
      },
    });

    return NextResponse.json({
      taskId: task.id,
      async: true,
      characterCount,
      message: `Export task created for ${characterCount} character${characterCount > 1 ? 's' : ''}`,
    });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to create export task' },
      { status: 500 }
    );
  }
}
