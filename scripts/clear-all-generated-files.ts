import * as fs from "fs";
import * as path from "path";

/**
 * Clear all generated files (images, audio, video, exports)
 * This script removes all generated content while preserving:
 * - Static assets (favicon, etc.)
 * - Library music files (BGM and SFX library)
 */

const PUBLIC_DIR = path.join(process.cwd(), "public");

// Directories to clean (relative to public/)
const DIRECTORIES_TO_CLEAN = [
    "audio",           // Generated audio files (TTS, narration)
    "video",           // Generated video files
    "images",          // Generated images (panels, characters, scenes)
    "exports",         // Exported episodes
];

// Directories/files to preserve
const PRESERVE_PATTERNS = [
    "favicon",
    "music",           // Library music files (BGM/SFX library)
];

interface CleanupStats {
    filesDeleted: number;
    dirsDeleted: number;
    totalSize: number;
    errors: string[];
}

function formatBytes(bytes: number): string {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(2)} ${sizes[i]}`;
}

function shouldPreserve(filePath: string): boolean {
    const relativePath = path.relative(PUBLIC_DIR, filePath);
    return PRESERVE_PATTERNS.some(pattern => 
        relativePath.includes(pattern)
    );
}

function deleteDirectory(dirPath: string, stats: CleanupStats): void {
    if (!fs.existsSync(dirPath)) {
        return;
    }

    if (shouldPreserve(dirPath)) {
        console.log(`  ⏭️  Preserving: ${path.relative(PUBLIC_DIR, dirPath)}`);
        return;
    }

    try {
        const items = fs.readdirSync(dirPath);

        for (const item of items) {
            const itemPath = path.join(dirPath, item);
            const stat = fs.statSync(itemPath);

            if (stat.isDirectory()) {
                deleteDirectory(itemPath, stats);
            } else {
                // Delete file
                const fileSize = stat.size;
                fs.unlinkSync(itemPath);
                stats.filesDeleted++;
                stats.totalSize += fileSize;
            }
        }

        // Remove empty directory
        fs.rmdirSync(dirPath);
        stats.dirsDeleted++;
    } catch (error) {
        const errorMsg = `Error deleting ${dirPath}: ${error instanceof Error ? error.message : String(error)}`;
        stats.errors.push(errorMsg);
        console.error(`  ❌ ${errorMsg}`);
    }
}

function cleanDirectory(dirName: string, stats: CleanupStats): void {
    const dirPath = path.join(PUBLIC_DIR, dirName);
    
    if (!fs.existsSync(dirPath)) {
        console.log(`  ⏭️  Directory does not exist: ${dirName}`);
        return;
    }

    console.log(`\n📁 Cleaning: ${dirName}/`);
    
    // For music directory, only delete generated files (bgm_*.mp3, sfx_*.mp3)
    // but preserve library files
    if (dirName === "music") {
        const items = fs.readdirSync(dirPath);
        let deletedCount = 0;
        
        for (const item of items) {
            const itemPath = path.join(dirPath, item);
            const stat = fs.statSync(itemPath);
            
            if (stat.isFile()) {
                // Delete generated files (bgm_*.mp3, sfx_*.mp3) but keep library files
                if (item.startsWith("bgm_") || item.startsWith("sfx_")) {
                    const fileSize = stat.size;
                    fs.unlinkSync(itemPath);
                    stats.filesDeleted++;
                    stats.totalSize += fileSize;
                    deletedCount++;
                }
            }
        }
        
        if (deletedCount > 0) {
            console.log(`  ✅ Deleted ${deletedCount} generated music files`);
        } else {
            console.log(`  ⏭️  No generated music files to delete`);
        }
        return;
    }

    // For other directories, delete everything
    deleteDirectory(dirPath, stats);
}

async function main() {
    console.log("🧹 Clearing all generated files...\n");
    console.log("This will delete:");
    console.log("  - Generated audio files (TTS, narration)");
    console.log("  - Generated video files");
    console.log("  - Generated images (panels, characters, scenes)");
    console.log("  - Exported episodes");
    console.log("  - Generated music files (bgm_*.mp3, sfx_*.mp3)");
    console.log("\nThis will preserve:");
    console.log("  - Library music files (BGM/SFX library)");
    console.log("  - Static assets (favicon, etc.)\n");

    const stats: CleanupStats = {
        filesDeleted: 0,
        dirsDeleted: 0,
        totalSize: 0,
        errors: [],
    };

    // Clean each directory
    for (const dir of DIRECTORIES_TO_CLEAN) {
        cleanDirectory(dir, stats);
    }

    // Also clean music directory (special handling)
    const musicDir = path.join(PUBLIC_DIR, "music");
    if (fs.existsSync(musicDir)) {
        cleanDirectory("music", stats);
    }

    // Summary
    console.log("\n" + "=".repeat(50));
    console.log("📊 Cleanup Summary:");
    console.log("=".repeat(50));
    console.log(`✅ Files deleted: ${stats.filesDeleted}`);
    console.log(`✅ Directories deleted: ${stats.dirsDeleted}`);
    console.log(`✅ Total size freed: ${formatBytes(stats.totalSize)}`);
    
    if (stats.errors.length > 0) {
        console.log(`\n⚠️  Errors encountered: ${stats.errors.length}`);
        stats.errors.forEach(error => console.log(`   - ${error}`));
    } else {
        console.log("\n✅ All files cleaned successfully!");
    }
}

main().catch((error) => {
    console.error("❌ Fatal error:", error);
    process.exit(1);
});

