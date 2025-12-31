import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import ffmpegPath from "@ffmpeg-installer/ffmpeg";
import { execFile } from "child_process";
import { promisify } from "util";

// =============================================================================
// Constants
// =============================================================================

const AUDIO_EXTENSIONS = [".mp3", ".wav", ".ogg"];
const MIN_VALID_FILE_SIZE = 1024; // 1KB

const execFileAsync = promisify(execFile);

// =============================================================================
// Helper Functions
// =============================================================================

/**
 * Check if an audio file is valid using ffmpeg
 */
async function isValidAudio(filePath: string): Promise<boolean> {
    try {
        // Run ffmpeg to check for errors
        // -v error: strict error logging
        // -i: input
        // -f null -: decode to nowhere
        await execFileAsync(ffmpegPath.path, ["-v", "error", "-i", filePath, "-f", "null", "-"]);
        return true;
    } catch {
        // If it exits with non-zero, it's corrupt or not audio
        return false;
    }
}

/**
 * Check if a file is an audio file based on extension
 */
function isAudioFile(filePath: string): boolean {
    return AUDIO_EXTENSIONS.some(ext => filePath.endsWith(ext));
}

/**
 * Clean a directory by removing invalid audio files
 * Returns the count of deleted files
 */
async function cleanDirectory(dir: string): Promise<number> {
    if (!fs.existsSync(dir)) return 0;

    let deletedCount = 0;
    const items = fs.readdirSync(dir);

    for (const item of items) {
        const fullPath = path.join(dir, item);
        const stat = fs.statSync(fullPath);

        if (stat.isDirectory()) {
            // Recursively clean subdirectories
            deletedCount += await cleanDirectory(fullPath);

            // Remove empty directories
            if (fs.readdirSync(fullPath).length === 0) {
                fs.rmdirSync(fullPath);
                console.log(`[SFX Clean] Removed empty directory: ${fullPath}`);
            }
        } else {
            // Check file validity
            const shouldDelete = await shouldDeleteFile(fullPath, stat);
            if (shouldDelete) {
                fs.unlinkSync(fullPath);
                deletedCount++;
            }
        }
    }

    return deletedCount;
}

/**
 * Determine if a file should be deleted
 */
async function shouldDeleteFile(filePath: string, stat: fs.Stats): Promise<boolean> {
    // Check 1: File is too small (likely placeholder or corrupt)
    if (stat.size < MIN_VALID_FILE_SIZE) {
        console.log(`[SFX Clean] Deleted small file: ${filePath}`);
        return true;
    }

    // Check 2: Audio file integrity
    if (isAudioFile(filePath)) {
        const isValid = await isValidAudio(filePath);
        if (!isValid) {
            console.log(`[SFX Clean] Deleted corrupt file: ${filePath}`);
            return true;
        }
    }

    return false;
}

interface SfxEntry {
    category: string;
    filename: string;
}

/**
 * Prune missing entries from the SFX data file
 * Returns the count of pruned entries
 */
function pruneMissingEntries(sfxDataPath: string, publicSfxDir: string): number {
    if (!fs.existsSync(sfxDataPath)) {
        console.log("[SFX Clean] sfxData.json not found, skipping prune");
        return 0;
    }

    try {
        const rawData = fs.readFileSync(sfxDataPath, "utf-8");
        const sfxList: SfxEntry[] = JSON.parse(rawData);

        if (!Array.isArray(sfxList)) {
            console.error("[SFX Clean] sfxData.json is not an array");
            return 0;
        }

        const originalLength = sfxList.length;
        const validSfx = sfxList.filter(sfx => {
            const filePath = path.join(publicSfxDir, sfx.category, sfx.filename);
            return fs.existsSync(filePath);
        });

        const prunedCount = originalLength - validSfx.length;

        if (prunedCount > 0) {
            fs.writeFileSync(sfxDataPath, JSON.stringify(validSfx, null, 2), "utf-8");
            console.log(`[SFX Clean] Pruned ${prunedCount} missing entries from library`);
        }

        return prunedCount;
    } catch (error) {
        console.error("[SFX Clean] Failed to parse sfxData.json:", error);
        return 0;
    }
}

/**
 * Build response message
 */
function buildResponseMessage(deletedCount: number, prunedCount: number, didPrune: boolean): string {
    const parts = [`Cleaned ${deletedCount} broken files.`];
    if (didPrune) {
        parts.push(`Pruned ${prunedCount} missing entries from library.`);
    }
    return parts.join(" ");
}

// =============================================================================
// Route Handler
// =============================================================================

export async function POST(req: Request) {
    try {
        const { prune } = await req.json().catch(() => ({ prune: false }));

        const publicSfxDir = path.join(process.cwd(), "public/sfx");
        const sfxDataPath = path.join(process.cwd(), "src/lib/audio/sfxData.json");

        // Step 1: Clean filesystem (remove invalid/corrupt files)
        const deletedCount = await cleanDirectory(publicSfxDir);

        // Step 2: Prune missing entries from config (if requested)
        let prunedCount = 0;
        if (prune) {
            prunedCount = pruneMissingEntries(sfxDataPath, publicSfxDir);
        }

        return NextResponse.json({
            success: true,
            deletedCount,
            prunedCount,
            message: buildResponseMessage(deletedCount, prunedCount, prune)
        });

    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Unknown error";
        console.error("[SFX Clean] Error:", error);
        return NextResponse.json({ success: false, error: errorMessage }, { status: 500 });
    }
}
