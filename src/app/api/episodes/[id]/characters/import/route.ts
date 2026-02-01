/**
 * Episode Character Import API
 *
 * POST /api/episodes/[id]/characters/import
 * Import characters to episode from ZIP file
 */

import { NextRequest, NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs';
import prisma from '@/lib/infra/db';
import { requireEpisodeOwnership } from '@/lib/auth/utils';
import { AsyncTaskType, AsyncTaskStatus } from '@prisma/client';
import type { ImportTaskMetadata } from '@/lib/characters/importExport';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: episodeId } = await params;

    // Check episode ownership
    const authResult = await requireEpisodeOwnership(episodeId);
    if (authResult instanceof NextResponse) {
      return authResult;
    }

    // Validate episode exists
    const episode = await prisma.episode.findUnique({
      where: { id: episodeId },
      select: { id: true },
    });

    if (!episode) {
      return NextResponse.json({ error: 'Episode not found' }, { status: 404 });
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
    const filename = `character_import_${episodeId}_${timestamp}.zip`;
    const zipFilePath = path.join(tempDir, filename);

    // Write file to disk
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    fs.writeFileSync(zipFilePath, buffer);

    // Create async task
    const metadata: ImportTaskMetadata = {
      targetType: 'episode',
      targetId: episodeId,
      zipFilePath,
      conflictResolution,
    };

    const task = await prisma.asyncTask.create({
      data: {
        episodeId,
        type: AsyncTaskType.CHARACTER_IMPORT_EPISODE,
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
