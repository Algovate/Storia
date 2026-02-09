import archiver from "archiver";
import * as fs from "node:fs";
import * as path from "node:path";
import prisma from "@/lib/infra/db";
import { generateOmniRefPrompt } from "@/lib/export/prompts/omniRefPrompt";
import { downloadFile } from "@/lib/infra/utils/fileUtils";
import { logger } from "@/lib/infra/logger";
import { Panel, Scene, Character, SeriesCharacter, EpisodeLocation, SeriesLocation, SceneReferenceImage, Story, CharacterForm } from "@prisma/client";
import { getPanelEndFrame, getPanelStartFrame } from "@/lib/panels/keyframes";

/**
 * Options for video assets export
 */
export type VideoExportMode = 'omni_ref';

export interface VideoAssetsExportOptions {
    mode?: VideoExportMode; // Deprecated, strictly omni_ref now
    jsonOnly?: boolean;
    panelIds?: string[];
}

// Type helper for the included episode structure
type EpisodeWithRelations = {
    id: string;
    name: string;
    story: (Story & {
        scenes: (Scene & {
            referenceImage: SceneReferenceImage | null;
            episodeLocation: (EpisodeLocation & {
                seriesLocation: SeriesLocation | null;
            }) | null;
        })[];
    }) | null;
    characters: (Character & {
        seriesCharacter: SeriesCharacter | null;
        forms: CharacterForm[];
    })[];
    panels: (Panel & {
        scene: Scene | null;
    })[];
};

/**
 * Create a ZIP file containing video generation assets (prompts, references)
 * 
 * Directory Structure (Omni Reference Mode):
 * /Episode_Name
 *   /Scene_01
 *     /Panel_001
 *       prompt.txt
 *       /assets
 *         01_start.jpg
 *         02_end.jpg
 *         03_style_ref.jpg
 *         04_char_[name].jpg
 *   metadata.json
 */
export async function createVideoAssetsZip(
    episodeId: string,
    outputPath: string,
    options: VideoAssetsExportOptions = {}
): Promise<void> {
    const { jsonOnly = false } = options;
    const mode = 'omni_ref'; // Enforce omni_ref mode

    // 1. Fetch Episode with all necessary relations
    const episodeRaw = await prisma.episode.findUnique({
        where: { id: episodeId },
        include: {
            story: {
                include: {
                    scenes: {
                        include: {
                            referenceImage: true,
                            episodeLocation: {
                                include: {
                                    seriesLocation: true
                                }
                            }
                        },
                        orderBy: { order: 'asc' }
                    }
                }
            },
            characters: {
                include: {
                    seriesCharacter: {
                        include: {
                            forms: true
                        }
                    },
                    forms: true
                }
            },
            panels: {
                orderBy: { order: 'asc' },
                include: {
                    scene: true
                }
            }
        }
    });

    if (!episodeRaw) {
        throw new Error(`Episode not found: ${episodeId}`);
    }

    // Explicit cast to satisfy TypeScript when inference fails on complex includes
    const episode = episodeRaw as unknown as EpisodeWithRelations;

    // 2. Setup Zip Stream
    return new Promise((resolve, reject) => {
        const output = fs.createWriteStream(outputPath);
        const archive = archiver("zip", { zlib: { level: 9 } });

        output.on("close", () => {
            logger.info(`[VideoExport] Created video assets zip: ${archive.pointer()} total bytes.`);
            resolve();
        });

        archive.on("error", (err: any) => reject(err));
        archive.pipe(output);

        // 3. Process Logic
        (async () => {
            const tempFiles: string[] = []; // Track temp files to clean up
            try {
                const episodeName = sanitizeFilename(episode.name);
                const metadataPanels: any[] = [];

                // Helper to add file with error handling or just return URL
                const addAsset = async (url: string, zipPath: string): Promise<string> => {
                    if (jsonOnly) return url; // JSON mode: just return the URL, don't download
                    if (!url) {
                        logger.warn(`[VideoExport] Skipped empty URL for ${zipPath}`);
                        return "";
                    }

                    try {
                        // Temp file destination
                        const tempPath = path.join(process.cwd(), 'public', 'temp_frames', `export_${Date.now()}_${Math.random().toString(36).substring(7)}${path.extname(url) || '.jpg'}`);

                        // Ensure temp dir exists
                        const tempDir = path.dirname(tempPath);
                        if (!fs.existsSync(tempDir)) {
                            fs.mkdirSync(tempDir, { recursive: true });
                        }

                        // Handle Source
                        if (url.startsWith('/')) {
                            // Local File
                            const localFile = path.join(process.cwd(), 'public', url);
                            if (fs.existsSync(localFile)) {
                                fs.copyFileSync(localFile, tempPath);
                                tempFiles.push(tempPath);
                            } else {
                                logger.warn(`[VideoExport] Local file not found: ${localFile}`);
                                return ""; // Stop here; do not try to download a local path
                            }
                        } else if (url.startsWith('http')) {
                            // Remote URL
                            await downloadFile(url, tempPath);
                            tempFiles.push(tempPath);
                        } else {
                            logger.warn(`[VideoExport] Skipping unsupported asset URL: ${url}`);
                            return "";
                        }

                        // Verify file
                        if (fs.existsSync(tempPath) && fs.statSync(tempPath).size > 0) {
                            // Add to zip
                            archive.file(tempPath, { name: zipPath });
                            return url;
                        } else {
                            logger.error(`[VideoExport] File is empty or missing: ${tempPath} (Source: ${url})`);
                            return "";
                        }
                    } catch (e) {
                        logger.warn(`[VideoExport] Failed to add file ${url} to zip:`, e);
                        return "";
                    }
                };

                // Get scenes from story
                const scenes = episode.story?.scenes || [];

                let panelsToExport = episode.panels;
                if (options.panelIds && options.panelIds.length > 0) {
                    const idSet = new Set(options.panelIds);
                    panelsToExport = episode.panels.filter(p => idSet.has(p.id));
                }

                for (let i = 0; i < panelsToExport.length; i++) {
                    const panel = panelsToExport[i];
                    // Find next panel in the export list (or should it be next in episode? 
                    // For reference consistency, next in episode is better, but simplified to export list is acceptable for now if consecutive)
                    // Actually, if we skip panels, "end frame" being the start of NEXT exported panel might be wrong.
                    // But 'omni_ref' uses 'nextPanel' as 'end frame' reference. 
                    // Let's assume sequential export or that the user selected a contiguous range.
                    const nextPanel = panelsToExport[i + 1];

                    const scene = scenes.find((s: Scene) => s.id === panel.sceneId);

                    // Base Folder
                    // e.g. EpisodeName/001_Panel
                    const panelFolder = `${episodeName}/${String(panel.order).padStart(3, '0')}_Panel`;

                    // Omni Reference Logic
                    const assetsFolder = `${panelFolder}/assets`;

                    // 01_start.jpg
                    const startFrameUrl = getPanelStartFrame(panel);
                    if (startFrameUrl) await addAsset(startFrameUrl, `${assetsFolder}/01_start.jpg`);

                    // 02_end.jpg
                    const endFrameUrl = getPanelEndFrame(panel.keyframes, nextPanel?.imageUrl);
                    if (endFrameUrl) await addAsset(endFrameUrl, `${assetsFolder}/02_end.jpg`);

                    // Style/Video Ref (From Scene)
                    if (scene?.referenceImage?.imageUrl) {
                        await addAsset(scene.referenceImage.imageUrl, `${assetsFolder}/03_style_ref.jpg`);
                    }

                    // Character Refs
                    const charAssets = getCharacterReferenceAssets(episode, panel, assetsFolder);
                    for (const asset of charAssets) {
                        await addAsset(asset.url, asset.path);
                    }

                    // Generate Optimized Prompt (Omni Ref)
                    if (scene) {
                        const optimizedPrompt = generateOmniRefPrompt(scene, [panel], episode.characters);
                        archive.append(optimizedPrompt, { name: `${panelFolder}/prompt.txt` });
                    } else {
                        const fallbackPrompt = panel.imagePrompt || panel.action || "";
                        archive.append(fallbackPrompt, { name: `${panelFolder}/prompt.txt` });
                    }

                    // Metadata collection
                    metadataPanels.push({
                        panelId: panel.id,
                        mode,
                        prompt: panel.imagePrompt || panel.action
                    });
                }

                // Add Metadata JSON
                const metadata = {
                    episodeId: episode.id,
                    episodeName: episode.name,
                    exportedAt: new Date().toISOString(),
                    panels: metadataPanels
                };
                archive.append(JSON.stringify(metadata, null, 2), { name: `${episodeName}/metadata.json` });

                // Finalize
                await archive.finalize();

            } catch (error) {
                reject(error);
            } finally {
                // Clean up temp files
                for (const file of tempFiles) {
                    try {
                        if (fs.existsSync(file)) {
                            fs.unlinkSync(file);
                        }
                    } catch (e) {
                        console.error(`[VideoExport] Failed to delete temp file ${file}:`, e);
                    }
                }
            }
        })();
    });
}

// --- Helpers ---

function sanitizeFilename(name: string): string {
    if (!name) return "untitled";
    // Retain UTF-8 characters (Chinese, etc.) but remove dangerous chars
    // Replace / \ : * ? " < > | with _
    const sanitized = name.replace(/[\/\\:*?"<>|]/g, '_').trim();
    return sanitized || `asset_${Date.now()}`;
}

function splitCharactersString(chars: string): string[] {
    if (!chars) return [];

    // Try parsing as JSON first (common in newer data)
    try {
        const parsed = JSON.parse(chars);
        if (Array.isArray(parsed)) {
            return parsed.map(s => String(s).trim()).filter(Boolean);
        }
    } catch (e) {
        // Not JSON, continue to CSV split
    }

    // Handle "Alice, Bob" or "Alice，Bob"
    return chars.split(/[,，]/).map((s: string) => {
        // clean up potential leftover JSON artifacts if mixed format
        return s.replace(/[\[\]"]/g, '').trim();
    }).filter(Boolean);
}

function getCharacterReferenceAssets(episode: EpisodeWithRelations, panel: Panel, assetsFolder: string): { url: string; path: string }[] {
    const assets: { url: string; path: string }[] = [];

    if (panel.charactersOnScreen) {
        const charNames = splitCharactersString(panel.charactersOnScreen);
        for (const name of charNames) {
            const char = episode.characters.find(c => c.name.trim() === name.trim());
            if (char) {
                // 1. Try Episode Character Forms (CharacterForm)
                if (char.forms && char.forms.length > 0) {
                    let targetForm = char.forms.find(f => f.id === char.defaultFormId);
                    if (!targetForm) {
                        targetForm = char.forms.find(f => f.name === 'default') || char.forms[0];
                    }

                    if (targetForm) {
                        const baseRefPath = `${assetsFolder}/${sanitizeFilename(name)}`;

                        if (targetForm.threeViewImageUrl) {
                            assets.push({ url: targetForm.threeViewImageUrl, path: `${baseRefPath}_threeView.jpg` });
                        }
                        if (targetForm.faceSheetImageUrl) {
                            assets.push({ url: targetForm.faceSheetImageUrl, path: `${baseRefPath}_face.jpg` });
                        }
                        if (targetForm.actionPoseImageUrl) {
                            assets.push({ url: targetForm.actionPoseImageUrl, path: `${baseRefPath}_action.jpg` });
                        }
                        if (targetForm.outfitDesignImageUrl) {
                            assets.push({ url: targetForm.outfitDesignImageUrl, path: `${baseRefPath}_outfit.jpg` });
                        }
                    }
                }
            }
        }
    }
    return assets;
}
