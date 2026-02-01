/**
 * Series Character Import API
 *
 * POST /api/series/[id]/characters/import
 * Import characters to series from ZIP file
 */

import { NextRequest, NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs';
import prisma from '@/lib/infra/db';
import { requireSeriesOwnership } from '@/lib/auth/utils';
import { AsyncTaskType, AsyncTaskStatus } from '@prisma/client';
import type { ImportTaskMetadata } from '@/lib/characters/importExport';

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

    // Validate series exists
    const series = await prisma.series.findUnique({
      where: { id: seriesId },
      select: { id: true },
    });

    if (!series) {
      return NextResponse.json({ error: 'Series not found' }, { status: 404 });
    }

    // Parse form data
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 });
    }

    // Validate file type
    if (!file.name.endsWith('.zip')) {
      return NextResponse.json(
        { error: 'File must be a ZIP archive' },
        { status: 400 }
      );
    }

    // Get conflict resolution strategy from query params
    const url = new URL(request.url);
    const conflictResolution = (url.searchParams.get('conflictResolution') ||
      'rename') as 'skip' | 'rename' | 'replace';

    if (!['skip', 'rename', 'replace'].includes(conflictResolution)) {
      return NextResponse.json(
        { error: 'Invalid conflictResolution parameter' },
        { status: 400 }
      );
    }

    // Save uploaded file to temp directory
    const tempDir = path.join(process.cwd(), 'public', 'temp_uploads');
    if (!fs.existsSync(tempDir)) {
      fs.mkdirSync(tempDir, { recursive: true });
    }

    const timestamp = Date.now();
    const filename = `character_import_series_${seriesId}_${timestamp}.zip`;
    const zipFilePath = path.join(tempDir, filename);

    // Write file to disk
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    fs.writeFileSync(zipFilePath, buffer);

    // Create async task
    // Note: Series tasks use a dummy episodeId (series ID) for task tracking
    const metadata: ImportTaskMetadata = {
      targetType: 'series',
      targetId: seriesId,
      zipFilePath,
      conflictResolution,
    };

    const task = await prisma.asyncTask.create({
      data: {
        episodeId: seriesId, // Use series ID as episodeId for task tracking
        type: AsyncTaskType.CHARACTER_IMPORT_SERIES,
        status: AsyncTaskStatus.PENDING,
        metadata: JSON.stringify(metadata),
        progress: 0,
      },
    });

    return NextResponse.json({
      taskId: task.id,
      async: true,
      message: 'Import task created',
    });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to create import task' },
      { status: 500 }
    );
  }
}
