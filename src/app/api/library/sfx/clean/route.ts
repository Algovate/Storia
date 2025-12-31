
import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

import ffmpegPath from "@ffmpeg-installer/ffmpeg";
import { execFile } from "child_process";
import { promisify } from "util";

const execFileAsync = promisify(execFile);

async function isValidAudio(filePath: string): Promise<boolean> {
    try {
        // Run ffmpeg to check for errors. 
        // -v error: strict error logging
        // -i: input
        // -f null -: decode to nowhere
        await execFileAsync(ffmpegPath.path, ['-v', 'error', '-i', filePath, '-f', 'null', '-']);
        return true;
    } catch (e) {
        // If it exits with non-zero, it's corrupt or not audio
        return false;
    }
}
export async function POST(req: Request) {
    try {
        const { prune } = await req.json().catch(() => ({ prune: false }));
        const publicSfxDir = path.join(process.cwd(), "public/sfx");
        const sfxDataPath = path.join(process.cwd(), "src/lib/audio/sfxData.json");

        let deletedCount = 0;
        let prunedCount = 0;

        // 1. Clean Filesystem
        async function cleanDir(dir: string) {
            if (!fs.existsSync(dir)) return;
            const items = fs.readdirSync(dir);
            for (const item of items) {
                const fullPath = path.join(dir, item);
                const stat = fs.statSync(fullPath);
                if (stat.isDirectory()) {
                    await cleanDir(fullPath);
                    if (fs.readdirSync(fullPath).length === 0) fs.rmdirSync(fullPath);
                } else {
                    // 1. Basic Size Check
                    if (stat.size < 1024) {
                        fs.unlinkSync(fullPath);
                        deletedCount++;
                        console.log(`Deleted small file: ${fullPath}`);
                        continue;
                    }

                    // 2. Deep Integrity Check
                    // Only check audio extensions to avoid checking weird files if any
                    if (fullPath.endsWith('.mp3') || fullPath.endsWith('.wav') || fullPath.endsWith('.ogg')) {
                        const isValid = await isValidAudio(fullPath);
                        if (!isValid) {
                            fs.unlinkSync(fullPath);
                            deletedCount++;
                            console.log(`Deleted corrupt file: ${fullPath}`);
                        }
                    }
                }
            }
        }
        await cleanDir(publicSfxDir);

        // 2. Prune Configuration (Remove missing entries)
        if (prune) {
            // Read current data specifically from file to ensure we edit source
            // Note: We import ENHANCED_SFX_LIBRARY, but we need to write back to json.
            // We'll read the raw file to preserve structure if possible, or just generate new.
            // The task implies sfxData.json exists.

            if (fs.existsSync(sfxDataPath)) {
                const rawData = fs.readFileSync(sfxDataPath, 'utf-8');
                let sfxList = [];
                try {
                    sfxList = JSON.parse(rawData);
                } catch (e) {
                    console.error("Failed to parse sfxData.json", e);
                }

                if (Array.isArray(sfxList)) {
                    const originalLength = sfxList.length;
                    const validSfx = sfxList.filter((sfx: any) => {
                        const filePath = path.join(publicSfxDir, sfx.category, sfx.filename);
                        return fs.existsSync(filePath);
                    });

                    if (validSfx.length !== originalLength) {
                        prunedCount = originalLength - validSfx.length;
                        fs.writeFileSync(sfxDataPath, JSON.stringify(validSfx, null, 2), 'utf-8');
                    }
                }
            }
        }

        const msgParts = [`Cleaned ${deletedCount} broken files.`];
        if (prune) msgParts.push(`Pruned ${prunedCount} missing entries from library.`);

        return NextResponse.json({
            success: true,
            message: msgParts.join(" ")
        });

    } catch (error: unknown) {
        const errorMessage = error instanceof Error ? error.message : "Unknown error";
        console.error("Clean error:", error);
        return NextResponse.json({ success: false, error: errorMessage }, { status: 500 });
    }
}
