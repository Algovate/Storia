import archiver, { type Archiver } from "archiver";
import * as fs from "node:fs";
import * as path from "node:path";
import prisma from "@/lib/infra/db";
import { generateOmniRefPrompt, EpisodeContext } from "@/lib/export/prompts/omniRefPrompt";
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

interface ExportAsset {
    slot: string;
    url: string;
    zipPath: string;
}

interface ExportPanel {
    panelId: string;
    panelOrder: number;
    mode: VideoExportMode;
    prompt: string;
    panelFolder: string;
    assets: ExportAsset[];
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

    const episodeName = sanitizeFilename(episode.name);
    const scenes = episode.story?.scenes || [];
    const panelsToExport = getPanelsToExport(episode.panels, options.panelIds);
    const panelIndexById = new Map(episode.panels.map((panel, index) => [panel.id, index]));

    const exportPanels: ExportPanel[] = panelsToExport.map((panel) => {
        const panelIndex = panelIndexById.get(panel.id);
        const nextPanel = panelIndex === undefined ? undefined : episode.panels[panelIndex + 1];
        const scene = scenes.find((s: Scene) => s.id === panel.sceneId);
        const panelFolder = `${episodeName}/${String(panel.order).padStart(3, "0")}_Panel`;
        const assetsFolder = `${panelFolder}/assets`;
        const assets: ExportAsset[] = [];

        const startFrameUrl = getPanelStartFrame(panel);
        if (startFrameUrl) {
            assets.push({ slot: "start", url: startFrameUrl, zipPath: `${assetsFolder}/01_start.jpg` });
        }

        const endFrameUrl = getPanelEndFrame(panel.keyframes, nextPanel?.imageUrl);
        if (endFrameUrl) {
            assets.push({ slot: "end", url: endFrameUrl, zipPath: `${assetsFolder}/02_end.jpg` });
        }

        if (scene?.referenceImage?.imageUrl) {
            assets.push({ slot: "style_ref", url: scene.referenceImage.imageUrl, zipPath: `${assetsFolder}/03_style_ref.jpg` });
        }

        const charAssets = getCharacterReferenceAssets(episode, panel, assetsFolder);
        for (const asset of charAssets) {
            assets.push({ slot: "character_ref", url: asset.url, zipPath: asset.path });
        }

        // Build episode-level visual style context for the prompt
        const episodeCtx: EpisodeContext = {
            stylePreset: (episode as any).stylePreset ?? null,
            styleDetail: (episode as any).styleDetail ?? null,
            colorPalette: (episode as any).colorPalette ?? null,
            lightingStyle: (episode as any).lightingStyle ?? null,
            textureStyle: (episode as any).textureStyle ?? null,
            cinematicStyle: (episode as any).cinematicStyle ?? null,
            toneGuideline: (episode as any).toneGuideline ?? null,
            negativePrompt: (episode as any).globalNegativePrompt ?? null,
            representationType: (episode as any).representationType ?? null,
        };

        const prompt = scene
            ? generateOmniRefPrompt(scene, [panel], episode.characters, episodeCtx)
            : panel.imagePrompt || panel.action || "";

        return {
            panelId: panel.id,
            panelOrder: panel.order,
            mode,
            prompt,
            panelFolder,
            assets,
        };
    });

    const metadata = {
        episodeId: episode.id,
        episodeName: episode.name,
        exportedAt: new Date().toISOString(),
        mode,
        panelCount: exportPanels.length,
        panels: exportPanels.map((panel) => ({
            panelId: panel.panelId,
            panelOrder: panel.panelOrder,
            mode: panel.mode,
            prompt: panel.prompt,
            assets: panel.assets.map((asset) => ({
                slot: asset.slot,
                url: asset.url,
                path: asset.zipPath,
            })),
        })),
    };

    if (jsonOnly) {
        fs.writeFileSync(outputPath, JSON.stringify(metadata, null, 2), "utf-8");
        return;
    }

    return new Promise((resolve, reject) => {
        const output = fs.createWriteStream(outputPath);
        const archive = archiver("zip", { zlib: { level: 9 } });
        const tempFiles: string[] = [];

        const cleanupTempFiles = () => {
            for (const file of tempFiles) {
                try {
                    if (fs.existsSync(file)) {
                        fs.unlinkSync(file);
                    }
                } catch (error) {
                    logger.warn(`[VideoExport] Failed to delete temp file ${file}`, { error });
                }
            }
        };

        output.on("close", () => {
            logger.info(`[VideoExport] Created video assets zip: ${archive.pointer()} total bytes.`);
            cleanupTempFiles();
            resolve();
        });

        archive.on("error", (error: unknown) => {
            cleanupTempFiles();
            reject(error);
        });
        archive.pipe(output);

        (async () => {
            try {
                for (const panel of exportPanels) {
                    for (const asset of panel.assets) {
                        await addAssetToArchive(asset.url, asset.zipPath, archive, tempFiles);
                    }
                    archive.append(panel.prompt, { name: `${panel.panelFolder}/prompt.txt` });
                }

                archive.append(JSON.stringify(metadata, null, 2), { name: `${episodeName}/metadata.json` });
                await archive.finalize();
            } catch (error) {
                cleanupTempFiles();
                reject(error);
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

function getPanelsToExport(
    allPanels: (Panel & { scene: Scene | null })[],
    panelIds?: string[]
): (Panel & { scene: Scene | null })[] {
    if (!panelIds || panelIds.length === 0) return allPanels;
    const idSet = new Set(panelIds);
    return allPanels.filter((panel) => idSet.has(panel.id));
}

async function addAssetToArchive(
    url: string,
    zipPath: string,
    archive: Archiver,
    tempFiles: string[]
): Promise<void> {
    if (!url) {
        logger.warn(`[VideoExport] Skipped empty URL for ${zipPath}`);
        return;
    }

    const tempPath = path.join(
        process.cwd(),
        "public",
        "temp_frames",
        `export_${Date.now()}_${Math.random().toString(36).slice(2)}${getAssetExtension(url)}`
    );
    const tempDir = path.dirname(tempPath);
    if (!fs.existsSync(tempDir)) {
        fs.mkdirSync(tempDir, { recursive: true });
    }

    try {
        if (url.startsWith("/")) {
            const localPath = resolvePublicLocalPath(url);
            if (!localPath) {
                logger.warn(`[VideoExport] Blocked unsafe local path for asset URL: ${url}`);
                return;
            }
            if (!fs.existsSync(localPath)) {
                logger.warn(`[VideoExport] Local file not found: ${localPath}`);
                return;
            }
            fs.copyFileSync(localPath, tempPath);
        } else if (url.startsWith("http://") || url.startsWith("https://")) {
            await downloadFile(url, tempPath);
        } else {
            logger.warn(`[VideoExport] Skipping unsupported asset URL: ${url}`);
            return;
        }

        if (!fs.existsSync(tempPath) || fs.statSync(tempPath).size === 0) {
            logger.warn(`[VideoExport] File is empty or missing after fetch: ${tempPath} (Source: ${url})`);
            return;
        }

        archive.file(tempPath, { name: zipPath });
        tempFiles.push(tempPath);
    } catch (error) {
        logger.warn(`[VideoExport] Failed to add file ${url} to zip`, { error });
        if (fs.existsSync(tempPath)) {
            fs.unlinkSync(tempPath);
        }
    }
}

function getAssetExtension(url: string): string {
    try {
        if (url.startsWith("http://") || url.startsWith("https://")) {
            const parsed = new URL(url);
            return path.extname(parsed.pathname) || ".jpg";
        }
        return path.extname(url) || ".jpg";
    } catch {
        return ".jpg";
    }
}

function resolvePublicLocalPath(urlPath: string): string | null {
    const publicDir = path.join(process.cwd(), "public");
    const normalizedPath = urlPath.replace(/^\/+/, "");
    const resolved = path.resolve(publicDir, normalizedPath);
    const publicPrefix = publicDir.endsWith(path.sep) ? publicDir : `${publicDir}${path.sep}`;

    if (resolved !== publicDir && !resolved.startsWith(publicPrefix)) {
        return null;
    }

    return resolved;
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
                    }
                }
            }
        }
    }
    return assets;
}
