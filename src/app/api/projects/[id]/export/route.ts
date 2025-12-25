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

        // Create export directory
        const exportDir = path.join(process.cwd(), "public", "exports", projectId);
        if (!fs.existsSync(exportDir)) {
            fs.mkdirSync(exportDir, { recursive: true });
        }

        // Collect panel URLs based on version parameter
        const isActionMode = project.comicMode === "action";
        const panelUrls = project.panels.map((p: { cleanImageUrl?: string | null; comicImageUrl?: string | null; imageUrl?: string | null }) => {
            if (isActionMode && version === "clean") {
                // For clean version, use cleanImageUrl if available
                return (p.cleanImageUrl || p.imageUrl || null);
            } else if (isActionMode && version === "comic") {
                // For comic version, use comicImageUrl if available
                return (p.comicImageUrl || p.imageUrl || null);
            } else {
                // For Normal Mode, use imageUrl
                return (p.imageUrl || null);
            }
        }).filter(Boolean) as string[];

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
                // For PNG, create an HTML page with download links for all panels
                filename = `${project.name.replace(/[^a-zA-Z0-9]/g, "_")}_panels.html`;
                const pngHtml = generatePngDownloadHtml(project.name, project.panels, panelUrls);
                fs.writeFileSync(path.join(exportDir, filename), pngHtml);
                exportUrl = `/exports/${projectId}/${filename}`;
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
            filename,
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
    const panelsHtml = panels.map((panel, index) => {
        // Use URL from panelUrls array (which already uses comicImageUrl for Action Mode)
        const imageUrl = panelUrls[index] || panel.imageUrl;
        return `
    <div class="panel">
      <img src="${imageUrl}" alt="Panel ${index + 1}" />
      ${panel.dialogue ? `<div class="dialogue">${panel.dialogue}</div>` : ""}
    </div>
  `;
    }).join("\n");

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

function generatePngDownloadHtml(title: string, panels: any[], panelUrls: string[]): string {
    const panelsHtml = panels.map((panel, index) => {
        // Use URL from panelUrls array (which already uses comicImageUrl for Action Mode)
        const imageUrl = panelUrls[index] || panel.imageUrl;
        return `
    <div class="panel-item">
      <div class="panel-preview">
        <img src="${imageUrl}" alt="Panel ${index + 1}" />
      </div>
      <div class="panel-info">
        <h3>分镜 ${index + 1}</h3>
        ${panel.dialogue ? `<p class="dialogue">"${panel.dialogue}"</p>` : ""}
        <a href="${imageUrl}" download="panel_${index + 1}.png" class="download-btn">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
            <polyline points="7 10 12 15 17 10"></polyline>
            <line x1="12" y1="15" x2="12" y2="3"></line>
          </svg>
          下载图片
        </a>
      </div>
    </div>
  `;
    }).join("\n");

    return `<!DOCTYPE html>
<html lang="zh">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} - PNG 图片下载</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      background: #f5f5f5;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      padding: 20px;
    }
    .container {
      max-width: 1200px;
      margin: 0 auto;
      background: white;
      border-radius: 12px;
      padding: 30px;
      box-shadow: 0 2px 10px rgba(0,0,0,0.1);
    }
    h1 {
      text-align: center;
      margin-bottom: 10px;
      font-size: 28px;
      color: #333;
    }
    .subtitle {
      text-align: center;
      color: #666;
      margin-bottom: 30px;
      font-size: 14px;
    }
    .download-all {
      text-align: center;
      margin-bottom: 30px;
      padding: 15px;
      background: #4f46e5;
      color: white;
      border-radius: 8px;
      cursor: pointer;
      font-size: 16px;
      font-weight: 500;
      transition: background 0.2s;
    }
    .download-all:hover {
      background: #4338ca;
    }
    .panels-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
      gap: 20px;
    }
    .panel-item {
      border: 1px solid #e5e5e5;
      border-radius: 8px;
      overflow: hidden;
      background: white;
      transition: transform 0.2s, box-shadow 0.2s;
    }
    .panel-item:hover {
      transform: translateY(-2px);
      box-shadow: 0 4px 12px rgba(0,0,0,0.1);
    }
    .panel-preview {
      width: 100%;
      aspect-ratio: 4/3;
      overflow: hidden;
      background: #f0f0f0;
    }
    .panel-preview img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    .panel-info {
      padding: 15px;
    }
    .panel-info h3 {
      font-size: 16px;
      margin-bottom: 8px;
      color: #333;
    }
    .panel-info .dialogue {
      font-size: 12px;
      color: #666;
      font-style: italic;
      margin-bottom: 12px;
    }
    .download-btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 8px 16px;
      background: #4f46e5;
      color: white;
      text-decoration: none;
      border-radius: 6px;
      font-size: 14px;
      transition: background 0.2s;
    }
    .download-btn:hover {
      background: #4338ca;
    }
    .footer {
      text-align: center;
      margin-top: 40px;
      padding-top: 20px;
      border-top: 1px solid #e5e5e5;
      color: #999;
      font-size: 12px;
    }
  </style>
</head>
<body>
  <div class="container">
    <h1>${title}</h1>
    <p class="subtitle">共 ${panels.length} 个分镜 - 点击下方按钮下载单个图片</p>
    <div class="panels-grid">
      ${panelsHtml}
    </div>
    <div class="footer">
      Generated with Storia - Consistent Comic Generation Platform
      <br>
      <small>提示：您可以使用浏览器的批量下载扩展来一次性下载所有图片</small>
    </div>
  </div>
  <script>
    // Add download all functionality (opens all links)
    document.addEventListener('DOMContentLoaded', function() {
      const downloadAllBtn = document.createElement('div');
      downloadAllBtn.className = 'download-all';
      downloadAllBtn.textContent = '批量下载所有图片（在新标签页中打开）';
      downloadAllBtn.onclick = function() {
        const links = document.querySelectorAll('.download-btn');
        links.forEach(link => {
          window.open(link.href, '_blank');
        });
      };
      document.querySelector('.panels-grid').parentNode.insertBefore(downloadAllBtn, document.querySelector('.panels-grid'));
    });
  </script>
</body>
</html>`;
}

function generatePrintableHtml(title: string, panelUrls: string[], panels: any[]): string {
    const panelsHtml = panels.map((panel, index) => {
        // Use URL from panelUrls array (which already uses comicImageUrl for Action Mode)
        const imageUrl = panelUrls[index] || panel.imageUrl;
        return `
    <div class="panel">
      <img src="${imageUrl}" alt="Panel ${index + 1}" />
      ${panel.dialogue ? `<div class="dialogue">"${panel.dialogue}"</div>` : ""}
    </div>
  `;
    }).join("\n");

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
