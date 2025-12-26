import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import * as fs from "node:fs";
import * as path from "node:path";
import {
  createPanelsZip,
  generateWebtoonHtml,
  cleanupOldExports,
  sanitizeProjectName,
  type PanelData,
} from "@/lib/exportUtils";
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
    const { format = "webtoon", version = "comic", width = 1024, height = 1024 } = body;

    // Get project with panels
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: {
        panels: {
          where: { imageUrl: { not: null } },
          orderBy: { order: "asc" },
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

    // Collect panel URLs based on version
    const isActionMode = project.comicMode === "action";
    const panelUrls = project.panels
      .map((p: { cleanImageUrl?: string | null; comicImageUrl?: string | null; imageUrl?: string | null }) => {
        if (isActionMode && version === "clean") {
          return p.cleanImageUrl || p.imageUrl || null;
        } else if (isActionMode && version === "comic") {
          return p.comicImageUrl || p.imageUrl || null;
        }
        return p.imageUrl || null;
      })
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
          Number(height)
        );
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
