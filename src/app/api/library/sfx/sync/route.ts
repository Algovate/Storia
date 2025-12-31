import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { loadRuntimeSfxLibrary } from "@/lib/audio/sfxLibraryRuntime";
import AdmZip from "adm-zip";
import { Readable } from "stream";
import { finished } from "stream/promises";
import { SunoAdapter } from "@/lib/musicAdapters/sunoAdapter";
import prisma from "@/lib/db";
import { AsyncTaskType } from "@prisma/client";

// =============================================================================
// Constants
// =============================================================================

const KENNEY_PACKS = [
    {
        name: "impact-sounds",
        url: "https://kenney.nl/data/assets/impact-sounds.zip"
    },
    {
        name: "ui-audio",
        url: "https://github.com/Calinou/kenney-interface-sounds/archive/refs/heads/master.zip"
    },
    {
        name: "rpg-audio",
        url: "https://github.com/Loppansson/kenney-rpg-audio-for-godot/archive/refs/heads/main.zip"
    }
];

const AUDIO_EXTENSIONS = [".mp3", ".ogg", ".wav"];

// =============================================================================
// Helper Functions
// =============================================================================

/**
 * Download a file from a URL to a destination path
 */
async function downloadFile(url: string, destPath: string): Promise<void> {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to download ${url}: ${res.statusText}`);
    if (!res.body) throw new Error(`No body in response from ${url}`);

    const fileStream = fs.createWriteStream(destPath);
    // @ts-expect-error: Types conflict between web streams and node streams
    await finished(Readable.fromWeb(res.body).pipe(fileStream));
}

/**
 * Download and extract a Kenney pack
 */
async function downloadAndExtractPack(
    pack: { name: string; url: string },
    tempDir: string
): Promise<boolean> {
    const zipPath = path.join(tempDir, `${pack.name}.zip`);

    try {
        console.log(`[SFX Sync] Downloading ${pack.name}...`);
        await downloadFile(pack.url, zipPath);

        console.log(`[SFX Sync] Extracting ${pack.name}...`);
        const zip = new AdmZip(zipPath);
        zip.extractAllTo(path.join(tempDir, pack.name), true);
        return true;
    } catch (err) {
        console.warn(`[SFX Sync] Could not download/extract ${pack.name}:`, err);
        return false;
    }
}

/**
 * Recursively scan a directory for audio files
 */
function scanForAudioFiles(dir: string): string[] {
    const results: string[] = [];

    if (!fs.existsSync(dir)) return results;

    const items = fs.readdirSync(dir);
    for (const item of items) {
        const fullPath = path.join(dir, item);
        const stat = fs.statSync(fullPath);

        if (stat.isDirectory()) {
            results.push(...scanForAudioFiles(fullPath));
        } else if (AUDIO_EXTENSIONS.some(ext => item.endsWith(ext))) {
            results.push(fullPath);
        }
    }

    return results;
}

/**
 * Normalize keywords for matching
 */
function normalizeKeyword(keyword: string): string {
    const mappings: Record<string, string> = {
        footsteps: "footstep",
        collision: "impact",
    };
    return mappings[keyword] || keyword;
}

/**
 * Extract keywords from an SFX filename
 */
function extractKeywords(filename: string): string[] {
    return filename
        .replace("sfx_", "")
        .replace(".mp3", "")
        .split("_")
        .map(normalizeKeyword);
}

/**
 * Find the best matching audio file for given keywords
 */
function findBestMatch(
    keywords: string[],
    audioFiles: string[],
    usedFiles: Set<string>
): string | undefined {
    // Strategy 1: Strict match - all keywords must be present
    let match = audioFiles.find(filePath => {
        const fileName = path.basename(filePath).toLowerCase();
        return keywords.every(k => fileName.includes(k));
    });

    // Strategy 2: Relaxed match - primary keyword only (if strict failed)
    if (!match && keywords.length > 0) {
        const primary = keywords[0];
        if (primary.length > 2) {
            match = audioFiles.find(filePath => {
                const fileName = path.basename(filePath).toLowerCase();
                return fileName.includes(primary) && !usedFiles.has(filePath);
            });
        }
    }

    return match;
}

/**
 * Map extracted audio files to library entries
 */
function mapExtractedFiles(
    audioFiles: string[],
    publicSfxDir: string,
    library: ReturnType<typeof loadRuntimeSfxLibrary>
): { mappedCount: number; usedFiles: Set<string> } {
    let mappedCount = 0;
    const usedFiles = new Set<string>();

    for (const sfx of library) {
        const targetPath = path.join(publicSfxDir, sfx.category, sfx.filename);

        // Skip if already exists
        if (fs.existsSync(targetPath)) continue;

        // Ensure target directory exists
        const targetDir = path.dirname(targetPath);
        if (!fs.existsSync(targetDir)) {
            fs.mkdirSync(targetDir, { recursive: true });
        }

        const keywords = extractKeywords(sfx.filename);
        const bestMatch = findBestMatch(keywords, audioFiles, usedFiles);

        if (bestMatch) {
            fs.copyFileSync(bestMatch, targetPath);
            usedFiles.add(bestMatch);
            mappedCount++;
            console.log(`[SFX Sync] Mapped ${path.basename(bestMatch)} -> ${sfx.filename}`);
        }
    }

    return { mappedCount, usedFiles };
}

/**
 * Generate missing SFX using Suno API
 */
async function generateMissingSfx(
    apiKey: string,
    publicSfxDir: string,
    library: ReturnType<typeof loadRuntimeSfxLibrary>
): Promise<{ generatedCount: number; errors: string[] }> {
    const suno = new SunoAdapter(apiKey);
    let generatedCount = 0;
    const errors: string[] = [];

    for (const sfx of library) {
        const targetPath = path.join(publicSfxDir, sfx.category, sfx.filename);

        // Check if missing or too small (< 1KB suggests corruption/placeholder)
        const isMissing = !fs.existsSync(targetPath);
        const isTooSmall = !isMissing && fs.statSync(targetPath).size < 1000;

        if (!isMissing && !isTooSmall) continue;

        console.log(`[SFX Sync] Generating missing SFX: ${sfx.id} (${sfx.nameEn})`);

        try {
            const prompt = `Sound Effect: ${sfx.nameEn}, ${sfx.description || sfx.nameEn}. Style: High quality, clear, professional sound effect.`;
            const results = await suno.generate(prompt, true, {
                model: "V4_5ALL",
                customMode: true
            });

            if (results.length > 0) {
                const trackId = results[0].id;

                await prisma.asyncTask.create({
                    data: {
                        projectId: "LIBRARY_SYSTEM",
                        panelId: null,
                        type: AsyncTaskType.SFX_GENERATION,
                        externalId: trackId,
                        model: "suno",
                        status: "PENDING",
                        metadata: JSON.stringify({
                            sfxId: sfx.id,
                            targetFilename: sfx.filename,
                            category: sfx.category
                        }),
                    },
                });

                generatedCount++;
            }
        } catch (err) {
            const message = err instanceof Error ? err.message : "Unknown error";
            console.error(`[SFX Sync] Failed to generate ${sfx.id}:`, message);
            errors.push(`${sfx.id}: ${message}`);
        }
    }

    return { generatedCount, errors };
}

// =============================================================================
// Route Handler
// =============================================================================

export async function POST(req: Request) {
    const tempDir = path.join(process.cwd(), "temp_sfx_download");
    const publicSfxDir = path.join(process.cwd(), "public/sfx");

    try {
        const body = await req.json().catch(() => ({}));
        const { generateMissing } = body;
        const apiKey = body.apiKey || process.env.SUNO_API_KEY;

        // Ensure temp directory exists
        if (!fs.existsSync(tempDir)) {
            fs.mkdirSync(tempDir, { recursive: true });
        }

        // Step 1: Download and extract all packs
        for (const pack of KENNEY_PACKS) {
            await downloadAndExtractPack(pack, tempDir);
        }

        // Step 2: Scan for all extracted audio files
        const audioFiles = scanForAudioFiles(tempDir);
        console.log(`[SFX Sync] Found ${audioFiles.length} extracted audio files.`);

        // Step 3: Map files to library entries
        const library = loadRuntimeSfxLibrary();
        const { mappedCount } = mapExtractedFiles(audioFiles, publicSfxDir, library);

        // Step 4: Generate missing files with Suno (if requested)
        let generatedCount = 0;
        let generationErrors: string[] = [];

        if (generateMissing && apiKey) {
            console.log("[SFX Sync] Starting Suno generation for missing files...");
            const result = await generateMissingSfx(apiKey, publicSfxDir, library);
            generatedCount = result.generatedCount;
            generationErrors = result.errors;
        }

        // Cleanup temp directory
        fs.rmSync(tempDir, { recursive: true, force: true });

        return NextResponse.json({
            success: true,
            mappedCount,
            generatedCount,
            errors: generationErrors.length > 0 ? generationErrors : undefined,
            message: `Synced ${mappedCount} files. Initiated ${generatedCount} generations.`
        });

    } catch (error) {
        // Cleanup on error
        if (fs.existsSync(tempDir)) {
            fs.rmSync(tempDir, { recursive: true, force: true });
        }

        const errorMessage = error instanceof Error ? error.message : "Unknown error";
        console.error("[SFX Sync] Error:", error);
        return NextResponse.json({ success: false, error: errorMessage }, { status: 500 });
    }
}
