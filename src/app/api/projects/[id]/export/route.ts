import { NextRequest, NextResponse } from "next/server";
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

// POST /api/projects/[id]/export - Export comic in specified format
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: projectId } = await params;
    const body = await request.json();
    const { format = "webtoon", version = "comic" } = body; // version: "comic" | "clean"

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
      return NextResponse.json(
        { error: "Project not found" },
        { status: 404 }
      );
    }

    if (project.panels.length === 0) {
      return NextResponse.json(
        { error: "No panels to export" },
        { status: 400 }
      );
    }

    // Create export directory and cleanup old exports
    const exportsBaseDir = path.join(process.cwd(), "public", "exports");
    const exportDir = path.join(exportsBaseDir, projectId);
    if (!fs.existsSync(exportDir)) {
      fs.mkdirSync(exportDir, { recursive: true });
    }

    // Clean up exports older than 1 hour
    cleanupOldExports(exportsBaseDir);

    // Collect panel URLs based on version parameter
    const isActionMode = project.comicMode === "action";
    const panelUrls = project.panels.map((p: { cleanImageUrl?: string | null; comicImageUrl?: string | null; imageUrl?: string | null }) => {
      if (isActionMode && version === "clean") {
        return (p.cleanImageUrl || p.imageUrl || null);
      } else if (isActionMode && version === "comic") {
        return (p.comicImageUrl || p.imageUrl || null);
      } else {
        return (p.imageUrl || null);
      }
    }).filter(Boolean) as string[];

    const safeProjectName = sanitizeProjectName(project.name);
    let exportUrl: string;
    let filename: string;

    switch (format) {
      case "webtoon":
        // For webtoon, provide an HTML file that displays images vertically
        filename = `${safeProjectName}_webtoon.html`;
        const htmlContent = generateWebtoonHtml(project.name, panelUrls, project.panels as PanelData[]);
        fs.writeFileSync(path.join(exportDir, filename), htmlContent);
        exportUrl = `/exports/${projectId}/${filename}`;
        break;

      case "png":
        // For PNG, create a ZIP file containing all panel images and subtitles
        filename = `${safeProjectName}_panels.zip`;
        const zipPath = path.join(exportDir, filename);
        await createPanelsZip(panelUrls, zipPath, safeProjectName, project.panels as PanelData[]);
        exportUrl = `/exports/${projectId}/${filename}`;
        break;

      default:
        return NextResponse.json(
          { error: "Unknown export format" },
          { status: 400 }
        );
    }

    return NextResponse.json({
      exportUrl,
      format,
      panelCount: project.panels.length,
      filename,
      message: `Export created successfully`,
    });
  } catch (error) {
    console.error("Failed to export:", error);
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json(
      { error: `Failed to export: ${errorMessage}` },
      { status: 500 }
    );
  }
}
