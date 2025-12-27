import archiver from "archiver";
import * as fs from "node:fs";
import * as path from "node:path";
import sharp from "sharp";
import ffmpeg from "fluent-ffmpeg";
import ffmpegInstaller from "@ffmpeg-installer/ffmpeg";

ffmpeg.setFfmpegPath(ffmpegInstaller.path);

// ============================================================================
// Types
// ============================================================================

export interface PanelData {
  id: string;
  order: number;
  imageUrl?: string | null;
  cleanImageUrl?: string | null;
  comicImageUrl?: string | null;
  audioUrl?: string | null;
  videoUrl?: string | null;
  dialogue?: string | null;
  videoDuration?: number | null;
  cameraMotion?: string | null;
  transitionType?: string | null;
  soundDesignSpec?: string | null; // JSON string
}

// ============================================================================
// ZIP Export Functions
// ============================================================================

/**
 * Create a ZIP file containing panel images and subtitle files
 */
export async function createPanelsZip(
  panelUrls: string[],
  outputPath: string,
  projectName: string,
  panels?: PanelData[],
  width: number = 1024,
  height: number = 1024,
  projectId?: string
): Promise<void> {
  ensureDirectoryExists(path.dirname(outputPath));

  const output = fs.createWriteStream(outputPath);
  const archive = archiver("zip", { zlib: { level: 6 } });

  // Set up promise to wait for archive completion
  const archivePromise = new Promise<void>((resolve, reject) => {
    output.on("close", () => resolve());
    output.on("error", (err) => reject(err));
    archive.on("error", (err) => reject(err));
    archive.on("warning", (err) => {
      if (err.code !== "ENOENT") {
        console.warn("Archiver warning:", err);
      }
    });
  });

  archive.pipe(output);

  // Add panel images (async with resize)
  const filesAdded = await addPanelImages(archive, panelUrls, projectName, width, height);

  if (filesAdded === 0) {
    throw new Error("No files to add to archive");
  }

  // Add subtitle files
  if (panels && panels.length > 0) {
    addSubtitleFiles(archive, panels, projectName);
    
    // Add render_spec.json
    const renderSpec = generateRenderSpec(panels, projectName);
    archive.append(Buffer.from(renderSpec, "utf-8"), {
      name: `${projectName}/render_spec.json`,
    });

    // Add sound_design.json (if any panel has sound design)
    const hasSoundDesign = panels.some((p) => p.soundDesignSpec);
    if (hasSoundDesign) {
      const soundDesign = generateSoundDesignSpec(panels, projectId);
      archive.append(Buffer.from(soundDesign, "utf-8"), {
        name: `${projectName}/sound_design.json`,
      });
    }
  }

  archive.finalize();
  await archivePromise;
}

async function addPanelImages(
  archive: archiver.Archiver,
  panelUrls: string[],
  projectName: string,
  width: number,
  height: number
): Promise<number> {
  let filesAdded = 0;
  for (let index = 0; index < panelUrls.length; index++) {
    const url = panelUrls[index];
    if (!url) continue;

    const filePath = path.join(process.cwd(), "public", url);
    if (fs.existsSync(filePath)) {
      const fileName = `panel_${String(index + 1).padStart(3, "0")}.png`;
      // Resize to specified size for consistent export dimensions
      const resizedBuffer = await sharp(filePath)
        .resize(width, height, {
          fit: "contain",
          background: { r: 255, g: 255, b: 255, alpha: 1 },
        })
        .png()
        .toBuffer();
      archive.append(resizedBuffer, { name: `${projectName}/images/${fileName}` });
      filesAdded++;
    }
  }
  return filesAdded;
}

/**
 * Create a ZIP file containing audio files
 * @param audioPanels - Array of {order, url} to preserve original panel numbering
 */
export async function createAudioZip(
  audioPanels: { order: number; url: string }[],
  outputPath: string,
  projectName: string
): Promise<void> {
  ensureDirectoryExists(path.dirname(outputPath));

  if (audioPanels.length === 0) {
    throw new Error("没有可导出的音频文件");
  }

  const output = fs.createWriteStream(outputPath);
  const archive = archiver("zip", { zlib: { level: 6 } });

  const archivePromise = new Promise<void>((resolve, reject) => {
    output.on("close", () => resolve());
    output.on("error", (err) => reject(err));
    archive.on("error", (err) => reject(err));
  });

  archive.pipe(output);

  let filesAdded = 0;
  for (const { order, url } of audioPanels) {
    const filePath = path.join(process.cwd(), "public", url);
    if (fs.existsSync(filePath)) {
      // Use original panel order for filename
      const fileName = `panel_${String(order).padStart(3, "0")}.mp3`;
      archive.file(filePath, { name: `${projectName}/audio/${fileName}` });
      filesAdded++;
    }
  }

  if (filesAdded === 0) {
    archive.abort();
    throw new Error("音频文件不存在或已被删除");
  }

  archive.finalize();
  await archivePromise;
}

/**
 * Create a ZIP file containing video files
 * @param videoPanels - Array of {order, url} to preserve original panel numbering
 */
export async function createVideoZip(
  videoPanels: { order: number; url: string }[],
  outputPath: string,
  projectName: string
): Promise<void> {
  ensureDirectoryExists(path.dirname(outputPath));

  if (videoPanels.length === 0) {
    throw new Error("没有可导出的视频文件");
  }

  const output = fs.createWriteStream(outputPath);
  const archive = archiver("zip", { zlib: { level: 0 } }); // Store only for faster export

  const archivePromise = new Promise<void>((resolve, reject) => {
    output.on("close", () => resolve());
    output.on("error", (err) => reject(err));
    archive.on("error", (err) => reject(err));
  });

  archive.pipe(output);

  let filesAdded = 0;
  for (const { order, url } of videoPanels) {
    const filePath = path.join(process.cwd(), "public", url);
    if (fs.existsSync(filePath)) {
      // Use original panel order for filename
      const fileName = `panel_${String(order).padStart(3, "0")}.mp4`;
      archive.file(filePath, { name: `${projectName}/video/${fileName}` });
      filesAdded++;
    }
  }

  if (filesAdded === 0) {
    archive.abort();
    throw new Error("视频文件不存在或已被删除");
  }

  archive.finalize();
  await archivePromise;
}

/**
 * Stitch multiple videos into one
 * First attempts stream copy for speed, falls back to re-encoding if needed
 */
export async function stitchVideo(
  videoUrls: string[],
  outputPath: string
): Promise<void> {
  ensureDirectoryExists(path.dirname(outputPath));

  const videoPaths = videoUrls
    .map((url) => path.join(process.cwd(), "public", url))
    .filter((p) => fs.existsSync(p));

  if (videoPaths.length === 0) {
    throw new Error("没有可拼接的视频文件");
  }

  // Create a temporary file list for ffmpeg concat demuxer
  const listFileName = `concat_list_${Date.now()}.txt`;
  const listFilePath = path.join(path.dirname(outputPath), listFileName);

  const fileContent = videoPaths.map((p) => `file '${p}'`).join("\n");
  fs.writeFileSync(listFilePath, fileContent);

  const cleanup = () => {
    try {
      if (fs.existsSync(listFilePath)) fs.unlinkSync(listFilePath);
    } catch (e) {
      console.warn("Failed to delete temp concat list:", e);
    }
  };

  // Try stream copy first (fast, but requires same codec)
  try {
    await new Promise<void>((resolve, reject) => {
      ffmpeg()
        .input(listFilePath)
        .inputOptions(["-f concat", "-safe 0"])
        .outputOptions(["-c copy"])
        .output(outputPath)
        .on("end", () => resolve())
        .on("error", (err) => reject(err))
        .run();
    });
    cleanup();
    return;
  } catch (streamCopyError) {
    console.warn("Stream copy failed, falling back to re-encoding:", streamCopyError);
    // Remove failed output if exists
    if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
  }

  // Fallback: Re-encode for compatibility
  return new Promise((resolve, reject) => {
    ffmpeg()
      .input(listFilePath)
      .inputOptions(["-f concat", "-safe 0"])
      .outputOptions([
        "-c:v libx264",
        "-preset fast",
        "-crf 23",
        "-c:a aac",
        "-b:a 192k",
        "-movflags +faststart"
      ])
      .output(outputPath)
      .on("end", () => {
        cleanup();
        resolve();
      })
      .on("error", (err) => {
        cleanup();
        reject(new Error(`视频拼接失败: ${err.message}`));
      })
      .run();
  });
}


function addSubtitleFiles(
  archive: archiver.Archiver,
  panels: PanelData[],
  projectName: string
): void {
  // SRT format
  const srtContent = generateSrtContent(panels);
  archive.append(Buffer.from(srtContent, "utf-8"), {
    name: `${projectName}/subtitles.srt`,
  });

  // Plain text format
  const textContent = generateTextSubtitles(panels);
  archive.append(Buffer.from(textContent, "utf-8"), {
    name: `${projectName}/subtitles.txt`,
  });

  // JSON format
  const jsonContent = JSON.stringify(
    panels.map((p, i) => ({ panel: i + 1, dialogue: p.dialogue || "" })),
    null,
    2
  );
  archive.append(Buffer.from(jsonContent, "utf-8"), {
    name: `${projectName}/subtitles.json`,
  });
}

/**
 * Generate render_spec.json with sound design information
 */
export function generateRenderSpec(
  panels: PanelData[],
  projectName: string
): string {
  let currentTime = 0;
  
  const renderSpec = {
    projectName,
    panels: panels.map((panel) => {
      const duration = panel.videoDuration || 5.0;
      const panelSpec: {
        id: string;
        order: number;
        duration: number;
        startTime: number;
        endTime: number;
        imageUrl: string;
        dialogue: string | null;
        audioUrl?: string;
        cameraMotion?: string | null;
        transitionType?: string | null;
        soundDesignSpec?: unknown;
      } = {
        id: panel.id,
        order: panel.order,
        duration,
        startTime: currentTime,
        endTime: currentTime + duration,
        imageUrl: `panels/${String(panel.order).padStart(3, "0")}.png`,
        dialogue: panel.dialogue || null,
      };

      // Add audio if available
      if (panel.audioUrl) {
        panelSpec.audioUrl = `audio/panel_${String(panel.order).padStart(3, "0")}.mp3`;
      }

      // Add video config
      if (panel.cameraMotion) {
        panelSpec.cameraMotion = panel.cameraMotion;
      }
      if (panel.transitionType) {
        panelSpec.transitionType = panel.transitionType;
      }

      // Add sound design spec
      if (panel.soundDesignSpec) {
        try {
          panelSpec.soundDesignSpec = JSON.parse(panel.soundDesignSpec);
        } catch {
          // If parsing fails, skip
        }
      }

      currentTime += duration;
      return panelSpec;
    }),
    totalDuration: currentTime,
  };

  return JSON.stringify(renderSpec, null, 2);
}

/**
 * Generate sound_design.json (standalone sound design file)
 */
export function generateSoundDesignSpec(
  panels: PanelData[],
  projectId?: string
): string {
  const soundDesign = {
    projectId: projectId || 'unknown',
    panels: panels
      .filter((p) => p.soundDesignSpec)
      .map((panel) => {
        try {
          const spec = JSON.parse(panel.soundDesignSpec!);
          return {
            panelId: panel.id,
            order: panel.order,
            ...spec,
          } as { panelId: string; order: number } & typeof spec;
        } catch {
          return null;
        }
      })
      .filter((item): item is NonNullable<typeof item> => item !== null),
  };

  return JSON.stringify(soundDesign, null, 2);
}

// ============================================================================
// Subtitle Generation
// ============================================================================

function generateSrtContent(panels: PanelData[]): string {
  const lines: string[] = [];
  let srtIndex = 1;

  panels.forEach((panel, index) => {
    if (panel.dialogue) {
      const startTime = formatSrtTime(index * 2);
      const endTime = formatSrtTime((index + 1) * 2);
      lines.push(`${srtIndex}`, `${startTime} --> ${endTime}`, panel.dialogue, "");
      srtIndex++;
    }
  });

  return lines.join("\n");
}

function formatSrtTime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  return `${pad2(hours)}:${pad2(mins)}:${pad2(secs)},000`;
}

function pad2(num: number): string {
  return String(num).padStart(2, "0");
}

function generateTextSubtitles(panels: PanelData[]): string {
  const lines = [`# ${panels.length} Panels Subtitles`, ""];
  panels.forEach((panel, index) => {
    lines.push(`[Panel ${index + 1}]`, panel.dialogue || "(无对话)", "");
  });
  return lines.join("\n");
}

// ============================================================================
// Webtoon HTML Export
// ============================================================================

export function generateWebtoonHtml(
  title: string,
  panelUrls: string[],
  panels: PanelData[]
): string {
  const panelsHtml = panels
    .map((panel, index) => {
      const imageUrl = panelUrls[index] || panel.imageUrl;
      const dialogueHtml = panel.dialogue
        ? `<div class="dialogue">${panel.dialogue}</div>`
        : "";
      return `<div class="panel"><img src="${imageUrl}" alt="Panel ${index + 1}" />${dialogueHtml}</div>`;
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
    body { background: #1a1a1a; color: white; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; }
    .container { max-width: 800px; margin: 0 auto; padding: 20px; }
    h1 { text-align: center; margin-bottom: 20px; font-size: 24px; }
    .panel { position: relative; margin-bottom: 2px; background: #2a2a2a; }
    .panel img { width: 100%; display: block; }
    .dialogue { position: absolute; bottom: 20px; left: 50%; transform: translateX(-50%); background: white; color: black; padding: 8px 16px; border-radius: 20px; font-size: 14px; max-width: 80%; text-align: center; box-shadow: 0 2px 10px rgba(0,0,0,0.3); }
    .footer { text-align: center; padding: 40px 20px; color: #666; font-size: 12px; }
  </style>
</head>
<body>
  <div class="container">
    <h1>${title}</h1>
    ${panelsHtml}
    <div class="footer">Generated with Storia - Consistent Comic Generation Platform</div>
  </div>
</body>
</html>`;
}

// ============================================================================
// Utility Functions
// ============================================================================

function ensureDirectoryExists(dir: string): void {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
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
  const sanitized = name
    .replace(/[^a-zA-Z0-9]/g, "_")
    .replace(/_+/g, "_")
    .substring(0, 30);

  if (!sanitized || sanitized === "_") {
    return `project_${Date.now()}`;
  }
  return sanitized;
}
