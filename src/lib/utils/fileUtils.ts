import * as fs from "node:fs";
import * as path from "node:path";

// ============================================================================
// File Utility Functions
// ============================================================================

/**
 * Download a file from a URL to a local path
 */
export async function downloadFile(url: string, destPath: string): Promise<void> {
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`Failed to download: ${response.status} ${response.statusText}`);
    }
    const buffer = await response.arrayBuffer();
    fs.writeFileSync(destPath, Buffer.from(buffer));
}

/**
 * Downloads a remote project video to permanent local storage
 * Returns the relative path for database storage (e.g. /video/generated/...)
 */
export async function downloadProjectVideo(
    remoteUrl: string,
    projectId: string,
    panelId: string
): Promise<string | null> {
    try {
        const videoDir = path.join(process.cwd(), "public", "video", "generated", projectId);
        ensureDirectoryExists(videoDir);

        const timestamp = Date.now();
        const filename = `${panelId}_${timestamp}.mp4`;
        const localPath = path.join(videoDir, filename);

        console.log(`[Download] Downloading video from ${remoteUrl.substring(0, 50)}...`);
        await downloadFile(remoteUrl, localPath);

        if (fs.existsSync(localPath)) {
            const relativePath = `/video/generated/${projectId}/${filename}`;
            console.log(`[Download] Saved to ${relativePath}`);
            return relativePath;
        }
        return null;
    } catch (err) {
        console.error(`[Download] Failed to download video for panel ${panelId}:`, err);
        return null;
    }
}

export function ensureDirectoryExists(dir: string): void {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
}

/**
 * Clean up old export files older than maxAge (default 1 hour)
 */
export function cleanupOldExports(
    exportsDir: string,
    maxAgeMs: number = 60 * 60 * 1000
): void {
    try {
        if (!fs.existsSync(exportsDir)) return;

        const now = Date.now();
        const entries = fs.readdirSync(exportsDir, { withFileTypes: true });

        for (const entry of entries) {
            const entryPath = path.join(exportsDir, entry.name);
            const stats = fs.statSync(entryPath);

            if (now - stats.mtimeMs > maxAgeMs) {
                if (entry.isDirectory()) {
                    fs.rmSync(entryPath, { recursive: true, force: true });
                } else {
                    fs.unlinkSync(entryPath);
                }
            }
        }
    } catch (error) {
        console.error("Error cleaning up exports:", error);
    }
}

/**
 * Get sanitized project name for file naming (ASCII only for cross-platform compatibility)
 */
export function sanitizeProjectName(name: string): string {
    const sanitized = name
        .replace(/[^a-zA-Z0-9]/g, "_")
        .replace(/_+/g, "_")
        .substring(0, 30);

    if (!sanitized || sanitized === "_") {
        return `project_${Date.now()}`;
    }
    return sanitized;
}
