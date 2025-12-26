import archiver from "archiver";
import * as fs from "node:fs";
import * as path from "node:path";

export interface PanelData {
  id: string;
  order: number;
  imageUrl?: string | null;
  cleanImageUrl?: string | null;
  comicImageUrl?: string | null;
  dialogue?: string | null;
}

/**
 * Create a ZIP file containing panel images and subtitle files
 * @param panelUrls Array of panel image URLs
 * @param panels Array of panel data with dialogues
 * @param outputPath Path to write the ZIP file
 * @param projectName Name of the project (used for folder naming)
 * @returns Promise that resolves when ZIP is created
 */
export async function createPanelsZip(
  panelUrls: string[],
  outputPath: string,
  projectName: string,
  panels?: PanelData[]
): Promise<void> {
  return new Promise((resolve, reject) => {
    // Ensure the directory exists
    const dir = path.dirname(outputPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const output = fs.createWriteStream(outputPath);
    const archive = archiver("zip", { zlib: { level: 6 } });

    output.on("close", () => resolve());
    output.on("error", (err) => reject(err));
    archive.on("error", (err) => reject(err));
    archive.on("warning", (err) => {
      if (err.code !== "ENOENT") {
        console.warn("Archiver warning:", err);
      }
    });

    archive.pipe(output);

    // Add each panel image to the ZIP
    let filesAdded = 0;
    panelUrls.forEach((url, index) => {
      if (url) {
        // Convert URL to file path
        const filePath = path.join(process.cwd(), "public", url);
        if (fs.existsSync(filePath)) {
          const ext = path.extname(filePath) || ".png";
          archive.file(filePath, {
            name: `${projectName}/images/panel_${String(index + 1).padStart(3, "0")}${ext}`,
          });
          filesAdded++;
        }
      }
    });

    if (filesAdded === 0) {
      reject(new Error("No files to add to archive"));
      return;
    }

    // Generate subtitle files if panels data is provided
    if (panels && panels.length > 0) {
      // Generate SRT subtitle file
      const srtContent = generateSrtContent(panels);
      archive.append(Buffer.from(srtContent, "utf-8"), { name: `${projectName}/subtitles.srt` });

      // Generate plain text subtitle file
      const textContent = generateTextSubtitles(panels);
      archive.append(Buffer.from(textContent, "utf-8"), { name: `${projectName}/subtitles.txt` });

      // Generate JSON metadata file
      const jsonContent = JSON.stringify(
        panels.map((p, i) => ({
          panel: i + 1,
          dialogue: p.dialogue || "",
        })),
        null,
        2
      );
      archive.append(Buffer.from(jsonContent, "utf-8"), { name: `${projectName}/subtitles.json` });
    }

    archive.finalize();
  });
}

/**
 * Generate SRT format subtitles from panel data
 */
function generateSrtContent(panels: PanelData[]): string {
  const lines: string[] = [];
  panels.forEach((panel, index) => {
    if (panel.dialogue) {
      const num = index + 1;
      // Using 2-second intervals per panel for SRT timing
      const startTime = formatSrtTime(index * 2);
      const endTime = formatSrtTime((index + 1) * 2);
      lines.push(`${num}`);
      lines.push(`${startTime} --> ${endTime}`);
      lines.push(panel.dialogue);
      lines.push("");
    }
  });
  return lines.join("\n");
}

/**
 * Format seconds to SRT timestamp format (HH:MM:SS,mmm)
 */
function formatSrtTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")},000`;
}

/**
 * Generate plain text subtitles from panel data
 */
function generateTextSubtitles(panels: PanelData[]): string {
  const lines: string[] = [];
  lines.push(`# ${panels.length} Panels Subtitles`);
  lines.push("");
  panels.forEach((panel, index) => {
    lines.push(`[Panel ${index + 1}]`);
    lines.push(panel.dialogue || "(无对话)");
    lines.push("");
  });
  return lines.join("\n");
}


/**
 * Create a ZIP file containing subtitle layer images
 * @param subtitleFiles Array of {filename, buffer} objects
 * @param outputPath Path to write the ZIP file
 * @param projectName Name of the project
 */
export async function createSubtitlesZip(
  subtitleFiles: Array<{ filename: string; buffer: Buffer }>,
  outputPath: string,
  projectName: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    // Ensure the directory exists
    const dir = path.dirname(outputPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const output = fs.createWriteStream(outputPath);
    const archive = archiver("zip", { zlib: { level: 6 } });

    output.on("close", () => resolve());
    output.on("error", (err) => reject(err));
    archive.on("error", (err) => reject(err));

    archive.pipe(output);

    subtitleFiles.forEach(({ filename, buffer }) => {
      archive.append(buffer, { name: `${projectName}_subtitles/${filename}` });
    });

    archive.finalize();
  });
}


/**
 * Generate Webtoon HTML content
 */
export function generateWebtoonHtml(
  title: string,
  panelUrls: string[],
  panels: PanelData[]
): string {
  const panelsHtml = panels
    .map((panel, index) => {
      const imageUrl = panelUrls[index] || panel.imageUrl;
      return `
    <div class="panel">
      <img src="${imageUrl}" alt="Panel ${index + 1}" />
      ${panel.dialogue ? `<div class="dialogue">${panel.dialogue}</div>` : ""}
    </div>
  `;
    })
    .join("\n");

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

/**
 * Generate printable HTML for PDF export
 */
export function generatePrintableHtml(
  title: string,
  panelUrls: string[],
  panels: PanelData[]
): string {
  const panelsHtml = panels
    .map((panel, index) => {
      const imageUrl = panelUrls[index] || panel.imageUrl;
      return `
    <div class="panel">
      <img src="${imageUrl}" alt="Panel ${index + 1}" />
      ${panel.dialogue ? `<div class="dialogue">"${panel.dialogue}"</div>` : ""}
    </div>
  `;
    })
    .join("\n");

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

/**
 * Clean up old export files older than maxAge (default 1 hour)
 */
export function cleanupOldExports(
  exportsDir: string,
  maxAgeMs: number = 60 * 60 * 1000
): void {
  try {
    if (!fs.existsSync(exportsDir)) return;

    const now = Date.now();
    const entries = fs.readdirSync(exportsDir, { withFileTypes: true });

    for (const entry of entries) {
      const entryPath = path.join(exportsDir, entry.name);
      const stats = fs.statSync(entryPath);

      if (now - stats.mtimeMs > maxAgeMs) {
        if (entry.isDirectory()) {
          fs.rmSync(entryPath, { recursive: true, force: true });
        } else {
          fs.unlinkSync(entryPath);
        }
      }
    }
  } catch (error) {
    console.error("Error cleaning up exports:", error);
  }
}

/**
 * Get sanitized project name for file naming (ASCII only for cross-platform compatibility)
 */
export function sanitizeProjectName(name: string): string {
  // Replace non-ASCII characters with underscore, keep only alphanumeric and underscore
  const sanitized = name.replace(/[^a-zA-Z0-9]/g, "_").replace(/_+/g, "_").substring(0, 30);
  // If the name becomes empty or only underscores, use a default
  if (!sanitized || sanitized === "_") {
    return `project_${Date.now()}`;
  }
  return sanitized;
}
