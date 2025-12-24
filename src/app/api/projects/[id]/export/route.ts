import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import * as fs from "node:fs";
import * as path from "node:path";

// POST /api/projects/[id]/export - Export comic in specified format
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: projectId } = await params;
        const body = await request.json();
        const { format = "webtoon" } = body;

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

        // Create export directory
        const exportDir = path.join(process.cwd(), "public", "exports", projectId);
        if (!fs.existsSync(exportDir)) {
            fs.mkdirSync(exportDir, { recursive: true });
        }

        // Collect panel URLs
        const panelUrls = project.panels.map(p => p.imageUrl).filter(Boolean) as string[];

        let exportUrl: string;
        let filename: string;

        switch (format) {
            case "webtoon":
                // For webtoon, we just provide an HTML file that displays images vertically
                filename = `${project.name.replace(/[^a-zA-Z0-9]/g, "_")}_webtoon.html`;
                const htmlContent = generateWebtoonHtml(project.name, panelUrls, project.panels);
                fs.writeFileSync(path.join(exportDir, filename), htmlContent);
                exportUrl = `/exports/${projectId}/${filename}`;
                break;

            case "png":
                // For PNG, we provide a zip instruction (actual zip would need additional libraries)
                // For now, just return the panel URLs
                exportUrl = panelUrls[0] || "";
                filename = "panels.zip";
                break;

            case "pdf":
                // For PDF, we generate an HTML page that can be printed to PDF
                filename = `${project.name.replace(/[^a-zA-Z0-9]/g, "_")}_print.html`;
                const pdfHtml = generatePrintableHtml(project.name, panelUrls, project.panels);
                fs.writeFileSync(path.join(exportDir, filename), pdfHtml);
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
            message: `Export created successfully`,
        });
    } catch (error) {
        console.error("Failed to export:", error);
        return NextResponse.json(
            { error: "Failed to export" },
            { status: 500 }
        );
    }
}

function generateWebtoonHtml(title: string, panelUrls: string[], panels: any[]): string {
    const panelsHtml = panels.map((panel, index) => `
    <div class="panel">
      <img src="${panel.imageUrl}" alt="Panel ${index + 1}" />
      ${panel.dialogue ? `<div class="dialogue">${panel.dialogue}</div>` : ""}
    </div>
  `).join("\n");

    return `<!DOCTYPE html>
<html lang="zh">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} - Webtoon</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      background: #1a1a1a;
      color: white;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    }
    .container {
      max-width: 800px;
      margin: 0 auto;
      padding: 20px;
    }
    h1 {
      text-align: center;
      margin-bottom: 20px;
      font-size: 24px;
    }
    .panel {
      position: relative;
      margin-bottom: 2px;
      background: #2a2a2a;
    }
    .panel img {
      width: 100%;
      display: block;
    }
    .dialogue {
      position: absolute;
      bottom: 20px;
      left: 50%;
      transform: translateX(-50%);
      background: white;
      color: black;
      padding: 8px 16px;
      border-radius: 20px;
      font-size: 14px;
      max-width: 80%;
      text-align: center;
      box-shadow: 0 2px 10px rgba(0,0,0,0.3);
    }
    .footer {
      text-align: center;
      padding: 40px 20px;
      color: #666;
      font-size: 12px;
    }
  </style>
</head>
<body>
  <div class="container">
    <h1>${title}</h1>
    ${panelsHtml}
    <div class="footer">
      Generated with Storia - Consistent Comic Generation Platform
    </div>
  </div>
</body>
</html>`;
}

function generatePrintableHtml(title: string, panelUrls: string[], panels: any[]): string {
    const panelsHtml = panels.map((panel, index) => `
    <div class="panel">
      <img src="${panel.imageUrl}" alt="Panel ${index + 1}" />
      ${panel.dialogue ? `<div class="dialogue">"${panel.dialogue}"</div>` : ""}
    </div>
  `).join("\n");

    return `<!DOCTYPE html>
<html lang="zh">
<head>
  <meta charset="UTF-8">
  <title>${title}</title>
  <style>
    @media print {
      .panel { page-break-inside: avoid; }
      body { margin: 0; }
    }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      background: white;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    }
    .container {
      max-width: 210mm;
      margin: 0 auto;
      padding: 10mm;
    }
    h1 {
      text-align: center;
      margin-bottom: 20px;
      font-size: 28px;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 10px;
    }
    .panel {
      border: 1px solid #eee;
      padding: 5px;
    }
    .panel img {
      width: 100%;
      display: block;
    }
    .dialogue {
      text-align: center;
      font-style: italic;
      margin-top: 5px;
      font-size: 12px;
      color: #333;
    }
    .footer {
      text-align: center;
      padding: 20px;
      color: #666;
      font-size: 10px;
      margin-top: 20px;
    }
    .print-btn {
      position: fixed;
      top: 20px;
      right: 20px;
      background: #4f46e5;
      color: white;
      border: none;
      padding: 10px 20px;
      border-radius: 8px;
      cursor: pointer;
      font-size: 14px;
    }
    .print-btn:hover {
      background: #4338ca;
    }
    @media print {
      .print-btn { display: none; }
    }
  </style>
</head>
<body>
  <button class="print-btn" onclick="window.print()">打印 / 保存为 PDF</button>
  <div class="container">
    <h1>${title}</h1>
    <div class="grid">
      ${panelsHtml}
    </div>
    <div class="footer">
      Generated with Storia - Consistent Comic Generation Platform
    </div>
  </div>
</body>
</html>`;
}
