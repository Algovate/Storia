import archiver from "archiver";


import { SoundDesignSpec } from "@/types/soundDesign";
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
  projectId?: string,
  projectDetails?: { description?: string | null; thumbnailUrl?: string | null }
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

    // Add CapCut draft files
    const { generateCapCutDraft, generateCapCutDraftInfo } = await import('./capcutExport');
    const capcutDraft = generateCapCutDraft(panels, { projectName, width, height });
    const draftId = JSON.parse(capcutDraft).id;
    archive.append(Buffer.from(capcutDraft, "utf-8"), {
      name: `${projectName}/capcut/draft_content.json`,
    });
    archive.append(Buffer.from(generateCapCutDraftInfo(projectName, draftId), "utf-8"), {
      name: `${projectName}/capcut/draft_info.json`,
    });
  }

  // Add publish_copy.txt (Story Abstract)
  if (projectDetails?.description) {
    archive.append(Buffer.from(projectDetails.description, "utf-8"), {
      name: `${projectName}/publish_copy.txt`,
    });
  }

  // Add cover.png (Thumbnail)
  if (projectDetails?.thumbnailUrl) {
    const thumbPath = path.join(process.cwd(), "public", projectDetails.thumbnailUrl);
    if (fs.existsSync(thumbPath)) {
      archive.file(thumbPath, { name: `${projectName}/cover.png` });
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
/**
 * Stitch multiple videos into one with complex audio mixing (Speech + BGM + SFX)
 * @param videoUrls List of panel video URLs
 * @param outputPath Destination file path
 * @param renderSpec Optional RenderSpec to drive audio mixing (if null, falls back to simple stitch)
 */
export async function stitchVideo(
  videoUrls: string[],
  outputPath: string,
  projectId?: string,
  panels?: PanelData[]
): Promise<{ downloadedVideos: Array<{ panelId: string; localPath: string }> }> {
  ensureDirectoryExists(path.dirname(outputPath));

  // Resolve video paths - handle both local paths and remote URLs
  const videoPaths: string[] = [];
  const downloadedVideos: Array<{ panelId: string; localPath: string }> = [];

  for (let i = 0; i < videoUrls.length; i++) {
    const url = videoUrls[i];
    const panel = panels?.[i];

    if (url.startsWith('http://') || url.startsWith('https://')) {
      // Remote URL - download to permanent local storage
      try {
        if (projectId) {
          // Save to permanent location
          const panelId = panel?.id || `panel_${i}`;
          const relativePath = await downloadProjectVideo(url, projectId, panelId);

          if (relativePath) {
            const localPath = path.join(process.cwd(), "public", relativePath);
            videoPaths.push(localPath);
            // Track for database update
            if (panel?.id) {
              downloadedVideos.push({ panelId: panel.id, localPath: relativePath });
            }
          }
        } else {
          // No projectId - use temp file (will be cleaned up)
          const tempPath = path.join(path.dirname(outputPath), `temp_video_${i}_${Date.now()}.mp4`);
          await downloadFile(url, tempPath);
          if (fs.existsSync(tempPath)) {
            videoPaths.push(tempPath);
          }
        }
      } catch (err) {
        console.error(`Failed to download video from ${url}:`, err);
      }
    } else {
      // Local path
      const localPath = path.join(process.cwd(), "public", url);
      if (fs.existsSync(localPath)) {
        videoPaths.push(localPath);
      }
    }
  }

  if (videoPaths.length === 0) {
    throw new Error("没有可拼接的视频文件");
  }

  // 1. Generate Concatenation List (Visuals)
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
    // Note: Downloaded videos are now saved permanently, no cleanup needed
  };


  // If no projectId or advanced features, use simple fallback
  // For MVP BGM support, we assume advanced mode if we have project context
  if (!projectId) {
    await simpleStitch(listFilePath, outputPath, cleanup);
    return { downloadedVideos };
  }

  // 2. Advanced Audio Mixing Logic
  // Strategy: Stitch Video (Visuals+Speech) -> Generate BGM/SFX Track -> Mix

  // Step A: Create base video (Visuals + Speech)
  const tempVideoPath = path.join(path.dirname(outputPath), `temp_base_${Date.now()}.mp4`);
  await simpleStitch(listFilePath, tempVideoPath, () => { }); // Don't cleanup list yet

  try {
    // Step B: Generate BGM/SFX Mix Track
    const mixedAudioPath = await generateMixedAudioTrack(panels || [], projectId, path.dirname(outputPath));

    if (!mixedAudioPath) {
      // No BGM/SFX, just move temp video to output
      fs.renameSync(tempVideoPath, outputPath);
      cleanup();
      return { downloadedVideos };
    }

    // Step C: Mix Base Video Audio + Generated Track
    // [0:a] is speech from video, [1:a] is generated music/sfx
    // We lower music volume slightly to ensure speech is clear (controlled in generateMixedAudioTrack ideally, but we can do it here too)
    // amix default handles volume, but explicit weights are safer.
    // Weights: 1.0 for Speech, 0.8 for Music (to be safe)
    await new Promise<void>((resolve, reject) => {
      ffmpeg()
        .input(tempVideoPath)
        .input(mixedAudioPath)
        .complexFilter([
          {
            filter: 'amix',
            options: { inputs: 2, duration: 'first', dropout_transition: 2, weights: '1 0.8' }
          }
        ])
        .outputOptions([
          "-c:v copy", // Copy video stream (no re-encode)
          "-c:a aac",
          "-b:a 192k"
        ])
        .output(outputPath)
        .on("end", () => resolve())
        .on("error", (err) => reject(err))
        .run();
    });

    // Cleanup temps
    if (fs.existsSync(tempVideoPath)) fs.unlinkSync(tempVideoPath);
    if (fs.existsSync(mixedAudioPath)) fs.unlinkSync(mixedAudioPath);
    cleanup();

  } catch (error) {
    console.error("Audio mixing failed, falling back to simple stitch", error);
    // Fallback: just use the temp video
    if (fs.existsSync(tempVideoPath)) {
      if (fs.existsSync(outputPath)) fs.unlinkSync(outputPath);
      fs.renameSync(tempVideoPath, outputPath);
    }
    cleanup();
  }

  return { downloadedVideos };
}

/**
 * Simple FFmpeg concat fallback
 */
function simpleStitch(listFilePath: string, outputPath: string, cleanup: () => void): Promise<void> {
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
 * Generate render_spec.json with multi-track timeline format (PRD 0.8)
 */
export function generateRenderSpec(
  panels: PanelData[],
  projectName: string
): string {
  let currentTime = 0;

  // Build video clips
  const videoClips = panels.map((panel) => {
    const duration = panel.videoDuration || 5.0;
    const clip = {
      id: `video_${panel.id}`,
      asset: panel.videoUrl
        ? `video/panel_${String(panel.order).padStart(3, "0")}.mp4`
        : `panels/${String(panel.order).padStart(3, "0")}.png`,
      start: currentTime,
      duration,
      panelId: panel.id,
      transitionOut: (panel.transitionType || 'cut') as 'cut' | 'fade' | 'dissolve' | 'wipe' | 'crossfade',
      transitionDuration: panel.transitionType === 'cut' ? 0 : 0.5,
    };
    currentTime += duration;
    return clip;
  });

  // Build audio voice clips (dialogue/narration)
  const audioVoiceClips = panels
    .filter((p) => p.audioUrl)
    .map((panel) => {
      const duration = panel.videoDuration || 5.0;
      const startTime = panels
        .slice(0, panels.findIndex((p) => p.id === panel.id))
        .reduce((sum, p) => sum + (p.videoDuration || 5.0), 0);
      return {
        id: `audio_voice_${panel.id}`,
        asset: `audio/panel_${String(panel.order).padStart(3, "0")}.mp3`,
        start: startTime,
        duration,
        volume: 1.0,
        fadeIn: 0.1,
        fadeOut: 0.1,
      };
    });

  // Build audio SFX clips from sound design
  const audioSfxClips: Array<{
    id: string;
    asset: string;
    start: number;
    duration: number;
    volume: number;
  }> = [];

  panels.forEach((panel) => {
    if (panel.soundDesignSpec) {
      try {
        const soundSpec = JSON.parse(panel.soundDesignSpec) as SoundDesignSpec;
        const panelStart = panels
          .slice(0, panels.findIndex((p) => p.id === panel.id))
          .reduce((sum, p) => sum + (p.videoDuration || 5.0), 0);

        if (soundSpec.soundEffects) {
          soundSpec.soundEffects.forEach((sfx, i) => {
            audioSfxClips.push({
              id: `sfx_${panel.id}_${i}`,
              asset: `sfx/${sfx.trackId}.mp3`,
              start: panelStart + (sfx.startTime || 0),
              duration: 2.0,
              volume: sfx.volume || 0.7,
            });
          });
        }
      } catch {
        // Skip if parsing fails
      }
    }
  });

  // Build subtitle items
  const subtitleItems = panels
    .filter((p) => p.dialogue)
    .map((panel) => {
      const panelStart = panels
        .slice(0, panels.findIndex((p) => p.id === panel.id))
        .reduce((sum, p) => sum + (p.videoDuration || 5.0), 0);
      const duration = panel.videoDuration || 5.0;
      return {
        text: panel.dialogue!,
        start: panelStart,
        end: panelStart + duration,
        style: 'default' as const,
      };
    });

  // Build the full RenderSpec
  const renderSpec = {
    version: '1.0' as const,
    projectId: panels[0]?.id ? panels[0].id.split('_')[0] : 'unknown',
    projectName,
    totalDuration: currentTime,
    output: {
      width: 1280,
      height: 720,
      fps: 30,
      format: 'mp4' as const,
    },
    timeline: {
      tracks: [
        { type: 'video' as const, clips: videoClips },
        { type: 'audio_voice' as const, clips: audioVoiceClips },
        { type: 'audio_sfx' as const, clips: audioSfxClips },
        { type: 'audio_bgm' as const, clips: [], autoDuck: { enabled: true, reduction: 0.3 } },
        { type: 'subtitle' as const, items: subtitleItems },
      ],
    },
    metadata: {
      createdAt: new Date().toISOString(),
      panelCount: panels.length,
      hasAudio: audioVoiceClips.length > 0,
      hasBGM: false,
    },
    // Legacy format for backward compatibility
    panels: panels.map((panel) => {
      const startTime = panels
        .slice(0, panels.findIndex((p) => p.id === panel.id))
        .reduce((sum, p) => sum + (p.videoDuration || 5.0), 0);
      const duration = panel.videoDuration || 5.0;
      return {
        id: panel.id,
        order: panel.order,
        duration,
        startTime,
        endTime: startTime + duration,
        imageUrl: `panels/${String(panel.order).padStart(3, "0")}.png`,
        dialogue: panel.dialogue || null,
        audioUrl: panel.audioUrl ? `audio/panel_${String(panel.order).padStart(3, "0")}.mp3` : undefined,
        cameraMotion: panel.cameraMotion || null,
        transitionType: panel.transitionType || null,
      };
    }),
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

/**
 * Download a file from a URL to a local path
 */
async function downloadFile(url: string, destPath: string): Promise<void> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to download: ${response.status} ${response.statusText}`);
  }
  const buffer = await response.arrayBuffer();
  fs.writeFileSync(destPath, Buffer.from(buffer));
}

/**
 * Downloads a remote project video to permanent local storage
 * Returns the relative path for database storage (e.g. /video/generated/...)
 */
export async function downloadProjectVideo(
  remoteUrl: string,
  projectId: string,
  panelId: string
): Promise<string | null> {
  try {
    const videoDir = path.join(process.cwd(), "public", "video", "generated", projectId);
    ensureDirectoryExists(videoDir);

    const timestamp = Date.now();
    const filename = `${panelId}_${timestamp}.mp4`;
    const localPath = path.join(videoDir, filename);

    console.log(`[Download] Downloading video from ${remoteUrl.substring(0, 50)}...`);
    await downloadFile(remoteUrl, localPath);

    if (fs.existsSync(localPath)) {
      const relativePath = `/video/generated/${projectId}/${filename}`;
      console.log(`[Download] Saved to ${relativePath}`);
      return relativePath;
    }
    return null;
  } catch (err) {
    console.error(`[Download] Failed to download video for panel ${panelId}:`, err);
    return null;
  }
}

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


/**
 * Generates a single mixed audio file containing BGM and SFX for the timeline
 */
async function generateMixedAudioTrack(panels: PanelData[], projectId: string, workDir: string): Promise<string | null> {
  if (!panels || panels.length === 0) return null;

  // Check if we have any sound design
  const hasSoundDesign = panels.some(p => p.soundDesignSpec);
  if (!hasSoundDesign) return null;

  const inputs: string[] = [];
  const filterComplex: string[] = [];
  let currentTime = 0;
  let inputIndex = 0;

  // Calculate total duration (unused for now but useful for future)
  // let totalDuration = 0;
  // panels.forEach(p => { totalDuration += (p.videoDuration || 5); });

  // Filter parts
  const mixOutputs: string[] = [];

  // 1. Process BGM
  for (const panel of panels) {
    const duration = panel.videoDuration || 5;
    let spec: SoundDesignSpec = {};
    try {
      if (panel.soundDesignSpec) spec = JSON.parse(panel.soundDesignSpec);
    } catch { }

    // Simple BGM Logic: If new track starts, add it
    if (spec.bgm && spec.bgm.action === 'start' && spec.bgm.trackId) {
      // Map trackId to filename (simple mapping for MVP)
      // We assume trackId corresponds to a filename in public/music
      // Specifically handling the IDs we defined in musicLibrary
      const filename = `${spec.bgm.trackId}.mp3`;
      const trackPath = path.join(process.cwd(), 'public/music', filename);

      if (fs.existsSync(trackPath)) {
        inputs.push(trackPath);
        // adelay: delayed start (in ms)
        const delayMs = Math.round(currentTime * 1000);
        // volume: adjust level
        const vol = spec.bgm.volume || 0.3;
        filterComplex.push(`[${inputIndex}:a]adelay=${delayMs}|${delayMs},volume=${vol}[bgm${inputIndex}]`);
        mixOutputs.push(`[bgm${inputIndex}]`);
        inputIndex++;
      }
    }

    // 2. Process SFX
    if (spec.soundEffects && Array.isArray(spec.soundEffects)) {
      for (const sfx of spec.soundEffects) {
        if (!sfx.trackId) continue;

        let filename = `${sfx.trackId}.mp3`;
        // Simple mapping based on our setup script
        if (sfx.trackId.startsWith('impact_')) filename = `sfx_${sfx.trackId.replace('impact_', '')}.mp3`;
        else if (sfx.trackId.startsWith('ambient_')) filename = `sfx_${sfx.trackId.replace('ambient_', '')}.mp3`;
        else if (sfx.trackId.startsWith('foley_')) filename = `sfx_${sfx.trackId.replace('foley_', '')}.mp3`;

        const sfxPath = path.join(process.cwd(), 'public/music', filename);

        if (fs.existsSync(sfxPath)) {
          inputs.push(sfxPath);
          const startTime = currentTime + (sfx.startTime || 0);
          const delayMs = Math.round(startTime * 1000);
          const vol = sfx.volume || 1.0;
          filterComplex.push(`[${inputIndex}:a]adelay=${delayMs}|${delayMs},volume=${vol}[sfx${inputIndex}]`);
          mixOutputs.push(`[sfx${inputIndex}]`);
          inputIndex++;
        }
      }
    }

    currentTime += duration;
  }

  if (inputs.length === 0) return null;

  // Create mix command
  // amix all outputs
  // We add 'inputs=N' and 'dropout_transition=0' to maintain volume
  const mixFilter = `${mixOutputs.join('')}amix=inputs=${mixOutputs.length}:duration=first:dropout_transition=0[out]`;
  filterComplex.push(mixFilter);

  const outputMixPath = path.join(workDir, `mixed_audio_${Date.now()}.mp3`);

  return new Promise((resolve) => {
    const cmd = ffmpeg();
    inputs.forEach(i => cmd.input(i));

    cmd.complexFilter(filterComplex)
      .map('[out]')
      .output(outputMixPath)
      .on('end', () => resolve(outputMixPath))
      .on('error', (err) => {
        console.error("Mixed audio generation error:", err);
        resolve(null); // Fail gracefully
      })
      .run();
  });
}
