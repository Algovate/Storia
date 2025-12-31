
import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { ENHANCED_SFX_LIBRARY } from "@/lib/audio/sfxLibrary";
import AdmZip from "adm-zip";
import { Readable } from "stream";
import { finished } from "stream/promises";
import { SunoAdapter } from "@/lib/musicAdapters/sunoAdapter";
import prisma from "@/lib/db";
import { AsyncTaskType } from "@prisma/client";
// Mapping of Kenney packs to our categories
const KENNEY_PACKS = [
    {
        name: "impact-sounds",
        // Unfortunately, there is no direct hotlinkable ZIP for Impact Sounds.
        // We leave this as a placeholder or legacy URL, but it will likely fail.
        // The user should validly expect this to be manually uploaded if sync fails.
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

// Helper to download file
async function downloadFile(url: string, destPath: string) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to download ${url}: ${res.statusText}`);
    if (!res.body) throw new Error(`No body in response from ${url}`);

    const fileStream = fs.createWriteStream(destPath);
    // @ts-expect-error: Types conflict between web streams and node streams
    await finished(Readable.fromWeb(res.body).pipe(fileStream));
}

export async function POST(req: Request) {
    try {
        const body = await req.json().catch(() => ({}));
        const { generateMissing } = body;
        const apiKey = body.apiKey || process.env.SUNO_API_KEY;

        const tempDir = path.join(process.cwd(), "temp_sfx_download");
        const publicSfxDir = path.join(process.cwd(), "public/sfx");

        if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir);

        // 1. Download missing packs
        for (const pack of KENNEY_PACKS) {
            const zipPath = path.join(tempDir, `${pack.name}.zip`);
            // Only download if we suspect missing files (simplification: always download for now or check if zip exists)
            console.log(`Downloading ${pack.name}...`);
            try {
                await downloadFile(pack.url, zipPath);
            } catch (ignore) {
                // Kenney might block programmed requests or URL changed. 
                // If getting 404, we can't do much automatically without user providing the file.
                console.warn(`Could not download ${pack.name}:`, ignore);
                continue;
            }

            // 2. Extract
            console.log(`Extracting ${pack.name}...`);
            try {
                const zip = new AdmZip(zipPath);
                zip.extractAllTo(path.join(tempDir, pack.name), true);
            } catch (err) {
                console.error(`Failed to extract ${pack.name}`, err);
            }
        }

        // 3. Map Files
        let mappedCount = 0;
        const allExtractedFiles: string[] = [];
        const usedFiles = new Set<string>(); // Track used source files to avoid duplicates if possible

        // Recursive function to find all audio files in temp dir
        function scanDir(dir: string) {
            const items = fs.readdirSync(dir);
            for (const item of items) {
                const fullPath = path.join(dir, item);
                if (fs.statSync(fullPath).isDirectory()) {
                    scanDir(fullPath);
                } else if (item.endsWith(".mp3") || item.endsWith(".ogg") || item.endsWith(".wav")) {
                    allExtractedFiles.push(fullPath);
                }
            }
        }
        scanDir(tempDir);

        console.log(`Found ${allExtractedFiles.length} extracted audio files.`);

        // Helper: Normalize keyword (e.g., "footsteps" -> "footstep")
        const normalize = (k: string) => {
            if (k === "footsteps") return "footstep";
            if (k === "collision") return "impact";
            return k;
        };

        // For each missing SFX in our library, try to find a match
        for (const sfx of ENHANCED_SFX_LIBRARY) {
            const targetPath = path.join(publicSfxDir, sfx.category, sfx.filename);

            // Skip if already exists
            if (fs.existsSync(targetPath)) continue;

            const targetDir = path.dirname(targetPath);
            if (!fs.existsSync(targetDir)) fs.mkdirSync(targetDir, { recursive: true });

            // Prepare Keywords
            const rawKeywords = sfx.filename.replace("sfx_", "").replace(".mp3", "").split("_");
            const keywords = rawKeywords.map(normalize);

            // Strategy 1: Strict Match (All keywords must be present)
            let bestMatch = allExtractedFiles.find(filePath => {
                // Skip if used? Maybe, but for now reuse is okay if it's the best fit.
                const fName = path.basename(filePath).toLowerCase();
                return keywords.every(k => fName.includes(k));
            });

            // Strategy 2: Relaxed Match (Primary keyword must be present)
            // Only if strictly failed.
            if (!bestMatch && keywords.length > 0) {
                const primary = keywords[0]; // e.g. "click" from "click_soft"
                // Only try if primary is significant
                if (primary.length > 2) {
                    bestMatch = allExtractedFiles.find(filePath => {
                        const fName = path.basename(filePath).toLowerCase();
                        return fName.includes(primary) && !usedFiles.has(filePath);
                    });
                }
            }

            if (bestMatch) {
                // Copy
                fs.copyFileSync(bestMatch, targetPath);
                mappedCount++;
                usedFiles.add(bestMatch);
                console.log(`Mapped ${path.basename(bestMatch)} to ${sfx.filename}`);
            }
        }

        // 4. (Optional) Generate Missing with Suno
        let generatedCount = 0;
        const generationErrors: string[] = [];

        if (generateMissing && apiKey) {
            console.log("Starting Suno generation for missing files...");
            const suno = new SunoAdapter(apiKey);

            for (const sfx of ENHANCED_SFX_LIBRARY) {
                const targetPath = path.join(publicSfxDir, sfx.category, sfx.filename);

                // If missing or empty
                if (!fs.existsSync(targetPath) || fs.statSync(targetPath).size < 1000) {
                    console.log(`Generating missing SFX: ${sfx.id} (${sfx.nameEn})`);

                    try {
                        const prompt = `Sound Effect: ${sfx.nameEn}, ${sfx.description || sfx.nameEn}. Style: High quality, clear, professional sound effect.`;
                        const results = await suno.generate(prompt, true, {
                            model: "V4_5ALL",
                            customMode: true
                        });

                        if (results.length > 0) {
                            const trackId = results[0].id;
                            // Create AsyncTask for polling
                            await prisma.asyncTask.create({
                                data: {
                                    projectId: "LIBRARY_SYSTEM", // Special project ID for library tasks
                                    panelId: null, // No panel
                                    type: AsyncTaskType.SFX_GENERATION,
                                    externalId: trackId,
                                    model: 'suno',
                                    status: 'PENDING',
                                    metadata: JSON.stringify({
                                        sfxId: sfx.id,
                                        targetFilename: sfx.filename,
                                        category: sfx.category
                                    }),
                                },
                            });
                            generatedCount++;
                        }
                    } catch (err: any) {
                        console.error(`Failed to generate ${sfx.id}`, err);
                        generationErrors.push(`${sfx.id}: ${err.message}`);
                    }
                }
            }
        }

        // Cleanup
        fs.rmSync(tempDir, { recursive: true, force: true });

        return NextResponse.json({
            success: true,
            mappedCount,
            generatedCount,
            errors: generationErrors.length > 0 ? generationErrors : undefined,
            message: `Synced ${mappedCount} files. Initiated ${generatedCount} generations.`
        });

    } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : "Unknown error";
        console.error("Sync error:", error);
        return NextResponse.json({ success: false, error: errorMessage }, { status: 500 });
    }
}
