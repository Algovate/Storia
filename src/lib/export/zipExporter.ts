import archiver from "archiver";
import * as fs from "node:fs";
import * as path from "node:path";
import { PanelData } from "@/types/episode";
import { generateSrtContent, generateTextSubtitles } from "./subtitleUtils";
import { generateCapCutDraft, generateCapCutDraftInfo, generateCapCutDraftJson } from "./capcut";
import { downloadFile } from "@/lib/infra/utils/fileUtils";

// ============================================================================
// ZIP Export Functions
// ============================================================================

// Create a ZIP file containing panel images and subtitle files
export async function createPanelsZip(
    panelUrls: string[],
    outputPath: string,
    episodeName: string,
    panels: PanelData[] = [],
    _width: number = 1024,
    _height: number = 1024,
    episodeId?: string,
    episodeDetails?: { description?: string | null; thumbnailUrl?: string | null }
): Promise<void> {
    return new Promise((resolve, reject) => {
        const output = fs.createWriteStream(outputPath);
        const archive = archiver("zip", { zlib: { level: 9 } });

        output.on("close", () => {
            console.log(`[ZIP] Created panels zip: ${archive.pointer()} total bytes. Target size: ${_width}x${_height}`);
            resolve();
        });

        archive.on("error", (err) => reject(err));
        archive.pipe(output);

        // Add panel images
        addPanelImages(archive, panelUrls, episodeName)
            .then(() => {
                // Add metadata/subtitles if panels provided
                if (panels && panels.length > 0) {
                    addSubtitleFiles(archive, panels, episodeName);

                    // Add metadata.json
                    const metadata = {
                        episode: episodeName,
                        description: episodeDetails?.description || "",
                        thumbnail: episodeDetails?.thumbnailUrl ? path.basename(episodeDetails.thumbnailUrl) : null,
                        panels: panels.map(p => ({
                            id: p.id,
                            order: p.order,
                            text: p.dialogue || p.narration || "",
                            image: `${episodeName}_panel_${String(p.order).padStart(3, '0')}.jpg`
                        }))
                    };
                    archive.append(JSON.stringify(metadata, null, 2), { name: "metadata.json" });
                }

                archive.finalize();
            })
            .catch(reject);
    });
}

async function addPanelImages(
    archive: archiver.Archiver,
    panelUrls: string[],
    episodeName: string
): Promise<number> {
    const fetchPromises = panelUrls.map(async (url, index) => {
        try {
            const filename = `${episodeName}_panel_${String(index + 1).padStart(3, "0")}.jpg`;

            // Handle relative URLs (local files in public folder)
            if (url.startsWith('/')) {
                const filePath = path.join(process.cwd(), 'public', url);
                if (fs.existsSync(filePath)) {
                    archive.file(filePath, { name: filename });
                    return 1;
                } else {
                    console.error(`Local file not found: ${filePath}`);
                    return 0;
                }
            }

            // Handle remote URLs
            const response = await fetch(url);
            if (!response.ok) throw new Error(`Failed to fetch ${url}`);

            const arrayBuffer = await response.arrayBuffer();
            const buffer = Buffer.from(arrayBuffer);

            archive.append(buffer, { name: filename });
            return 1;
        } catch (error) {
            console.error(`Failed to add panel ${index + 1} to zip:`, error);
            return 0;
        }
    });

    const results = await Promise.all(fetchPromises);
    return results.reduce((a: number, b: number) => a + b, 0);
}

// Create a ZIP file containing audio files
export async function createAudioZip(
    audioPanels: { order: number; url: string }[],
    outputPath: string,
    episodeName: string
): Promise<void> {
    return new Promise((resolve, reject) => {
        const output = fs.createWriteStream(outputPath);
        const archive = archiver("zip", { zlib: { level: 9 } });

        output.on("close", resolve);
        archive.on("error", reject);
        archive.pipe(output);

        const promises = audioPanels.map(async (p) => {
            try {
                const res = await fetch(p.url);
                if (res.ok) {
                    const buf = Buffer.from(await res.arrayBuffer());
                    const name = `${episodeName}_audio_${String(p.order).padStart(3, "0")}.mp3`;
                    archive.append(buf, { name });
                }
            } catch (e) {
                console.error(`Failed to add audio for panel ${p.order}`, e);
            }
        });

        Promise.all(promises).then(() => archive.finalize());
    });
}

// Create a ZIP file containing video files
export async function createVideoZip(
    videoPanels: { order: number; url: string }[],
    outputPath: string,
    episodeName: string
): Promise<void> {
    return new Promise((resolve, reject) => {
        const output = fs.createWriteStream(outputPath);
        const archive = archiver("zip", { zlib: { level: 9 } });

        output.on("close", resolve);
        archive.on("error", reject);
        archive.pipe(output);

        const tempDir = path.join(process.cwd(), 'public', 'temp_frames');
        if (!fs.existsSync(tempDir)) {
            fs.mkdirSync(tempDir, { recursive: true });
        }

        const promises = videoPanels.map(async (p) => {
            let tempFilePath: string | null = null;
            try {
                // Download to temp file using downloadFile for consistent error handling
                tempFilePath = path.join(tempDir, `video_${p.order}_${Date.now()}_${Math.random().toString(36).substring(7)}.mp4`);
                await downloadFile(p.url, tempFilePath);

                // Read file and add to archive
                const buf = fs.readFileSync(tempFilePath);
                const name = `${episodeName}_video_${String(p.order).padStart(3, "0")}.mp4`;
                archive.append(buf, { name });
            } catch (e) {
                console.error(`Failed to add video for panel ${p.order}`, e);
            } finally {
                // Clean up temp file
                if (tempFilePath && fs.existsSync(tempFilePath)) {
                    try {
                        fs.unlinkSync(tempFilePath);
                    } catch (cleanupErr) {
                        console.warn(`Failed to cleanup temp file ${tempFilePath}:`, cleanupErr);
                    }
                }
            }
        });

        Promise.all(promises).then(() => archive.finalize());
    });
}

function addSubtitleFiles(
    archive: archiver.Archiver,
    panels: PanelData[],
    episodeName: string
): void {
    // SRT
    const srtContent = generateSrtContent(panels);
    archive.append(srtContent, { name: `${episodeName}.srt` });

    // TXT Script
    const txtContent = generateTextSubtitles(panels);
    archive.append(txtContent, { name: `${episodeName}_script.txt` });
}

// Create a ZIP file for CapCut Draft Import
export async function createCapCutZip(
    exportPath: string,
    episodeName: string,
    panels: PanelData[],
    options: { width: number; height: number; fps?: number }
): Promise<void> {
    return new Promise((resolve, reject) => {
        const output = fs.createWriteStream(exportPath);
        const archive = archiver("zip", { zlib: { level: 9 } });

        output.on("close", resolve);
        archive.on("error", reject);
        archive.pipe(output);

        // 1. Generate JSONs
        try {
            const draftContent = generateCapCutDraft(panels, {
                episodeName,
                width: options.width,
                height: options.height,
                fps: options.fps,
            });

            // Parse ID from content to use in info and folder naming
            const contentObj = JSON.parse(draftContent);
            const draftId = contentObj.id;
            const rootFolder = `${draftId}/`;

            // Calculate duration for draft.json
            let totalDuration = 0;
            panels.forEach(p => {
                totalDuration += (p.videoDuration || 5.0);
            });
            const durationMicro = Math.floor(totalDuration * 1000000);

            // Generate draft.json (Essential)
            const draftJson = generateCapCutDraftJson({
                episodeName,
                width: options.width,
                height: options.height,
                fps: options.fps,
            }, draftId);

            // Inject duration into draft.json (hacky but effective since we didn't update the signature to accept it yet or passed 0)
            const draftJsonObj = JSON.parse(draftJson);
            draftJsonObj.duration = durationMicro;

            // Generate draft_info.json (Optional/Legacy but good)
            const draftInfo = generateCapCutDraftInfo(episodeName, draftId);

            // Append to Zip with Root Folder
            archive.append(JSON.stringify(draftJsonObj, null, 2), { name: `${rootFolder}draft.json` });
            archive.append(draftContent, { name: `${rootFolder}draft_content.json` });
            archive.append(draftInfo, { name: `${rootFolder}draft_info.json` });

            // 1.2 Add subtitle files (optional extras, can put in root or separate)
            // Let's put them in the draft folder for convenience
            const srtContent = generateSrtContent(panels);
            archive.append(srtContent, { name: `${rootFolder}${episodeName}.srt` });

            // 2. Add Media Files
            const promises: Promise<void>[] = [];

            panels.forEach((panel) => {
                const padOrder = String(panel.order).padStart(3, '0');

                // Video or Image
                // Priority: Silent Video (aiVideoUrl) > Mixed Video (videoUrl) > Image
                const videoSourceUrl = panel.aiVideoUrl || panel.videoUrl;

                if (videoSourceUrl) {
                    promises.push(addFileToArchive(archive, videoSourceUrl, `${rootFolder}material/video/panel_${padOrder}.mp4`));
                } else if (panel.imageUrl) {
                    // Use .png 
                    promises.push(addFileToArchive(archive, panel.imageUrl, `${rootFolder}material/image/${padOrder}.png`));
                }

                // Audio
                if (panel.audioUrl) {
                    promises.push(addFileToArchive(archive, panel.audioUrl, `${rootFolder}material/audio/panel_${padOrder}.mp3`));
                }
            });

            Promise.all(promises).then(() => archive.finalize());
        } catch (error) {
            reject(error);
        }
    });
}

async function addFileToArchive(archive: archiver.Archiver, url: string, archivePath: string): Promise<void> {
    try {
        // Handle relative URLs (local files)
        if (url.startsWith('/')) {
            const filePath = path.join(process.cwd(), 'public', url);
            if (fs.existsSync(filePath)) {
                archive.file(filePath, { name: archivePath });
                return;
            } else {
                // Fallback: try to see if it works without /public (unlikely in Next.js but safe)
                if (fs.existsSync(path.join(process.cwd(), url))) {
                    archive.file(path.join(process.cwd(), url), { name: archivePath });
                    return;
                }
                console.warn(`[CapCut Export] Local file not found: ${filePath}`);
            }
        }

        // Handle remote URLs
        // Note: fetch might fail if it's a relative URL that didn't get caught above (e.g. no leading slash?)
        if (url.startsWith('http')) {
            const res = await fetch(url);
            if (res.ok) {
                const buf = Buffer.from(await res.arrayBuffer());
                archive.append(buf, { name: archivePath });
            } else {
                console.warn(`[CapCut Export] Failed to fetch remote file: ${url} status: ${res.status}`);
            }
        } else if (!url.startsWith('/')) {
            // Try treating as relative file
            const filePath = path.join(process.cwd(), 'public', '/' + url);
            if (fs.existsSync(filePath)) {
                archive.file(filePath, { name: archivePath });
            }
        }

    } catch (e) {
        console.error(`Failed to add file ${url} to CapCut zip:`, e);
    }
}
