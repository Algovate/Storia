import archiver from "archiver";
import * as fs from "node:fs";
import * as path from "node:path";
import { PanelData } from "@/types/project";
import { generateSrtContent, generateTextSubtitles } from "./subtitleUtils";
import { generateCapCutDraft, generateCapCutDraftInfo } from "../capcutExport";

// ============================================================================
// ZIP Export Functions
// ============================================================================

// Create a ZIP file containing panel images and subtitle files
export async function createPanelsZip(
    panelUrls: string[],
    outputPath: string,
    projectName: string,
    panels: PanelData[] = [],
    _width: number = 1024,
    _height: number = 1024,
    projectId?: string,
    projectDetails?: { description?: string | null; thumbnailUrl?: string | null }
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
        addPanelImages(archive, panelUrls, projectName)
            .then(() => {
                // Add metadata/subtitles if panels provided
                if (panels && panels.length > 0) {
                    addSubtitleFiles(archive, panels, projectName);

                    // Add metadata.json
                    const metadata = {
                        project: projectName,
                        description: projectDetails?.description || "",
                        thumbnail: projectDetails?.thumbnailUrl ? path.basename(projectDetails.thumbnailUrl) : null,
                        panels: panels.map(p => ({
                            id: p.id,
                            order: p.order,
                            text: p.dialogue || p.narration || "",
                            image: `${projectName}_panel_${String(p.order).padStart(3, '0')}.jpg`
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
    projectName: string
): Promise<number> {
    const fetchPromises = panelUrls.map(async (url, index) => {
        try {
            const filename = `${projectName}_panel_${String(index + 1).padStart(3, "0")}.jpg`;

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
    projectName: string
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
                    const name = `${projectName}_audio_${String(p.order).padStart(3, "0")}.mp3`;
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
    projectName: string
): Promise<void> {
    return new Promise((resolve, reject) => {
        const output = fs.createWriteStream(outputPath);
        const archive = archiver("zip", { zlib: { level: 9 } });

        output.on("close", resolve);
        archive.on("error", reject);
        archive.pipe(output);

        const promises = videoPanels.map(async (p) => {
            try {
                const res = await fetch(p.url);
                if (res.ok) {
                    const buf = Buffer.from(await res.arrayBuffer());
                    const name = `${projectName}_video_${String(p.order).padStart(3, "0")}.mp4`;
                    archive.append(buf, { name });
                }
            } catch (e) {
                console.error(`Failed to add video for panel ${p.order}`, e);
            }
        });

        Promise.all(promises).then(() => archive.finalize());
    });
}

function addSubtitleFiles(
    archive: archiver.Archiver,
    panels: PanelData[],
    projectName: string
): void {
    // SRT
    const srtContent = generateSrtContent(panels);
    archive.append(srtContent, { name: `${projectName}.srt` });

    // TXT Script
    const txtContent = generateTextSubtitles(panels);
    archive.append(txtContent, { name: `${projectName}_script.txt` });
}

// Create a ZIP file for CapCut Draft Import
export async function createCapCutZip(
    exportPath: string,
    projectName: string,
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
                projectName,
                width: options.width,
                height: options.height,
                fps: options.fps,
            });

            // Parse ID from content to use in info
            const contentObj = JSON.parse(draftContent);
            const draftInfo = generateCapCutDraftInfo(projectName, contentObj.id);

            archive.append(draftContent, { name: "draft_content.json" });
            archive.append(draftInfo, { name: "draft_info.json" });

            // 1.1 Add standardized metadata (from Structure Export)
            const metadata = {
                project: projectName,
                panels: panels.map(p => ({
                    id: p.id,
                    order: p.order,
                    text: p.dialogue || p.narration || "",
                    image: `${projectName}_panel_${String(p.order).padStart(3, '0')}.jpg`
                }))
            };
            archive.append(JSON.stringify(metadata, null, 2), { name: "metadata.json" });

            // 1.2 Add subtitle files
            addSubtitleFiles(archive, panels, projectName);

            // 2. Add Media Files
            const promises: Promise<void>[] = [];

            panels.forEach((panel) => {
                const padOrder = String(panel.order).padStart(3, '0');

                // Video or Image
                // Priority: Silent Video (aiVideoUrl) > Mixed Video (videoUrl) > Image
                const videoSourceUrl = panel.aiVideoUrl || panel.videoUrl;

                if (videoSourceUrl) {
                    promises.push(addFileToArchive(archive, videoSourceUrl, `Resources/video/panel_${padOrder}.mp4`));
                } else if (panel.imageUrl) {
                    // Use .png as expected by capcutExport.ts default logic (it handles both but let's match)
                    // The capcutExport logic says: 
                    // const mediaPath = panel.videoUrl ? ... : `Resources/panels/${String(panel.order).padStart(3, '0')}.png`;
                    promises.push(addFileToArchive(archive, panel.imageUrl, `Resources/panels/${padOrder}.png`));
                }

                // Audio
                if (panel.audioUrl) {
                    promises.push(addFileToArchive(archive, panel.audioUrl, `Resources/audio/panel_${padOrder}.mp3`));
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
