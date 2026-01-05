import * as fs from "node:fs";
import * as path from "node:path";

// ============================================================================
// File Utility Functions
// ============================================================================

/**
 * Download a file from a URL to a local path
 */
export async function downloadFile(url: string, destPath: string, headers?: Record<string, string>): Promise<void> {
    const response = await fetch(url, { headers });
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

        // Check if this is a GPTProto /content endpoint that requires auth
        let headers: Record<string, string> | undefined;
        if (remoteUrl.includes('gptproto.com') && remoteUrl.includes('/content')) {
            const apiKey = process.env.GPTPROTO_API_KEY;
            if (apiKey) {
                headers = { 'Authorization': apiKey };
                console.log(`[Download] Using GPTProto authorization for /content endpoint`);
            }
        }

        await downloadFile(remoteUrl, localPath, headers);

        // Check if file was downloaded and has content
        if (fs.existsSync(localPath)) {
            const stats = fs.statSync(localPath);
            if (stats.size === 0) {
                console.error(`[Download] Downloaded file is empty (0 bytes) for panel ${panelId}`);
                fs.unlinkSync(localPath);
                return null;
            }
            console.log(`[Download] Successfully saved video to ${localPath} (${stats.size} bytes) for panel ${panelId}`);
            
            // Verify it's a valid video file by checking file extension and minimum size (at least 1KB)
            if (stats.size < 1024) {
                console.error(`[Download] Downloaded file is too small (${stats.size} bytes), likely not a valid video`);
                fs.unlinkSync(localPath);
                return null;
            }
            
            const relativePath = `/video/generated/${projectId}/${filename}`;
            return relativePath;
        }
        console.error(`[Download] File was not created at ${localPath} for panel ${panelId}`);
        return null;
    } catch (err) {
        const errorMessage = err instanceof Error ? err.message : String(err);
        console.error(`[Download] Failed to download video for panel ${panelId} from ${remoteUrl}:`, errorMessage);
        
        // Clean up partial download if it exists
        const videoDir = path.join(process.cwd(), "public", "video", "generated", projectId);
        const timestamp = Date.now();
        const filename = `${panelId}_${timestamp}.mp4`;
        const localPath = path.join(videoDir, filename);
        if (fs.existsSync(localPath)) {
            try {
                fs.unlinkSync(localPath);
                console.log(`[Download] Cleaned up partial download at ${localPath}`);
            } catch (cleanupErr) {
                console.warn(`[Download] Failed to cleanup partial download:`, cleanupErr);
            }
        }
        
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
