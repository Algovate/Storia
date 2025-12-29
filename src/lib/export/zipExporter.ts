import archiver from "archiver";
import * as fs from "node:fs";
import * as path from "node:path";
import { PanelData } from "@/types/project";
import { generateSrtContent, generateTextSubtitles } from "./subtitleUtils";

// ============================================================================
// ZIP Export Functions
// ============================================================================

// Create a ZIP file containing panel images and subtitle files
export async function createPanelsZip(
    panelUrls: string[],
    outputPath: string,
    projectName: string,
    panels: PanelData[] = [],
    width: number = 1024,
    height: number = 1024,
    projectId?: string,
    projectDetails?: { description?: string | null; thumbnailUrl?: string | null }
): Promise<void> {
    return new Promise((resolve, reject) => {
        const output = fs.createWriteStream(outputPath);
        const archive = archiver("zip", { zlib: { level: 9 } });

        output.on("close", () => {
            console.log(`[ZIP] Created panels zip: ${archive.pointer()} total bytes`);
            resolve();
        });

        archive.on("error", (err) => reject(err));
        archive.pipe(output);

        // Add panel images
        addPanelImages(archive, panelUrls, projectName, width, height)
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
    projectName: string,
    _width: number,
    _height: number
): Promise<number> {
    const fetchPromises = panelUrls.map(async (url, index) => {
        try {
            const response = await fetch(url);
            if (!response.ok) throw new Error(`Failed to fetch ${url}`);

            const arrayBuffer = await response.arrayBuffer();
            const filename = `${projectName}_panel_${String(index + 1).padStart(3, "0")}.jpg`;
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
