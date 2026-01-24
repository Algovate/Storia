import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { AsyncTaskType } from "@prisma/client";
import {
  buildPanelWhereClause,
  validateExportInput,
  ExportErrors,
  type ExportFormat,
} from "@/lib/export/shared";
import {
  getEpisodeId,
  handleApiError,
  successResponse,
  notFoundResponse,
  badRequestResponse,
} from "@/lib/api/utils";

// POST /api/episodes/[id]/export - Export comic in specified format
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const episodeId = await getEpisodeId(params);
    const body = await request.json();
    const { format = "webtoon", width = 1024, height = 1024, panelIds } = body;

    const exportFormat = format as ExportFormat;

    // Validate input
    const validation = validateExportInput(exportFormat, width, height, panelIds);
    if (!validation.valid) {
      return badRequestResponse(validation.error || ExportErrors.VALIDATION_FAILED);
    }

    // Verify episode exists and get basic info
    const episode = await prisma.episode.findUnique({
      where: { id: episodeId },
      select: {
        id: true,
        name: true,
        story: { select: { id: true } },
      },
    });

    if (!episode) {
      return notFoundResponse(ExportErrors.EPISODE_NOT_FOUND);
    }

    // Build panel where clause to check if panels exist
    const panelWhere = buildPanelWhereClause(exportFormat, panelIds);
    const panelCount = await prisma.panel.count({
      where: {
        episodeId,
        ...panelWhere,
      },
    });

    if (panelCount === 0) {
      return badRequestResponse(ExportErrors.NO_PANELS);
    }

    // Validate panelIds belong to this episode if provided
    if (panelIds && Array.isArray(panelIds) && panelIds.length > 0) {
      const validPanelCount = await prisma.panel.count({
        where: {
          id: { in: panelIds },
          episodeId,
        },
      });

      if (validPanelCount !== panelIds.length) {
        return badRequestResponse("Some panel IDs do not belong to this episode");
      }
    }

    // Create async task for all formats (unified processing)
    const task = await prisma.asyncTask.create({
      data: {
        episodeId,
        type: AsyncTaskType.EXPORT_GENERATION,
        status: "PENDING",
        metadata: JSON.stringify({
          format: exportFormat,
          width: Number(width),
          height: Number(height),
          panelIds: panelIds || undefined,
          episodeName: episode.name,
        }),
      },
    });

    return successResponse({
      taskId: task.id,
      async: true,
      message: "Export task queued",
      format: exportFormat,
    }, 202);
  } catch (error) {
    return handleApiError(error, "export");
  }
}
