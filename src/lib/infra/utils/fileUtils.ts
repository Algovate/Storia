import * as fs from "node:fs";
import * as path from "node:path";
import { YunwuClient } from "@/lib/video/adapters/yunwu/client";

// ============================================================================
// URL Detection Utilities
// ============================================================================

/**
 * Check if a URL is a Yunwu/Alibaba OSS URL
 */
export function isYunwuUrl(url: string): boolean {
    return url.includes('oss-us-west-1.aliyuncs.com') ||
           url.includes('midjourney-plus') ||
           url.includes('yunwu.ai');
}

/**
 * Check if a URL is a GPTProto /content endpoint
 */
function isGPTProtoContentUrl(url: string): boolean {
    return url.includes('gptproto.com') && url.includes('/content');
}

// ============================================================================
// File Utility Functions
// ============================================================================

/**
 * Download a file from a URL to a local path
 * Includes timeout handling (5min for video files), detailed error logging, and retry logic (max 3 attempts with exponential backoff)
 */
export async function downloadFile(
    url: string,
    destPath: string,
    headers?: Record<string, string>,
    options?: { timeoutMs?: number; maxRetries?: number }
): Promise<void> {
    const timeoutMs = options?.timeoutMs ?? 300000; // Default 5 minutes for video downloads (increased from 60s)
    const maxRetries = options?.maxRetries ?? 3;
    const urlDisplay = url.length > 50 ? `${url.substring(0, 50)}...` : url;

    const downloadWithRetry = async (attempt: number): Promise<void> => {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

        try {
            const response = await fetch(url, {
                headers,
                signal: controller.signal,
            });

            // Don't retry on HTTP 4xx errors (client errors) - these won't succeed on retry
            if (!response.ok) {
                const isClientError = response.status >= 400 && response.status < 500;
                if (isClientError || attempt >= maxRetries) {
                    throw new Error(`Failed to download: ${response.status} ${response.statusText}`);
                }
                // Retry on 5xx server errors
                const backoffMs = 1000 * Math.pow(2, attempt - 1);
                console.warn(`[downloadFile] HTTP ${response.status} from ${urlDisplay}, retrying in ${backoffMs}ms (attempt ${attempt}/${maxRetries})`);
                await new Promise(resolve => setTimeout(resolve, backoffMs));
                return downloadWithRetry(attempt + 1);
            }

            const buffer = await response.arrayBuffer();
            fs.writeFileSync(destPath, Buffer.from(buffer));
            clearTimeout(timeoutId);
        } catch (error) {
            clearTimeout(timeoutId);

            // Retry on network errors (AbortError, fetch failures, TLS/SSL errors) if we have retries left
            const isNetworkError = error instanceof Error && (
                error.name === 'AbortError' ||
                error.message.includes('fetch failed') ||
                error.message.includes('network') ||
                error.message.toLowerCase().includes('tls') ||
                error.message.toLowerCase().includes('ssl') ||
                error.message.toLowerCase().includes('secure') ||
                error.message.toLowerCase().includes('certificate') ||
                (error.cause && String(error.cause).toLowerCase().includes('tls')) ||
                (error.cause && String(error.cause).toLowerCase().includes('ssl'))
            );

            if (isNetworkError && attempt < maxRetries) {
                const backoffMs = 1000 * Math.pow(2, attempt - 1);
                const errorType = error.name === 'AbortError' ? 'timeout' : 'network error';
                console.warn(`[downloadFile] ${errorType} for ${urlDisplay}, retrying in ${backoffMs}ms (attempt ${attempt}/${maxRetries})`);
                await new Promise(resolve => setTimeout(resolve, backoffMs));
                return downloadWithRetry(attempt + 1);
            }

            // Log detailed error information before throwing
            if (error instanceof Error) {
                const errorWithCode = error as Error & { code?: string };
                // Extract domain from URL for better error context
                let domain = '';
                try {
                    const urlObj = new URL(url);
                    domain = urlObj.hostname;
                } catch {
                    // Invalid URL, skip domain extraction
                }
                
                const errorDetails = {
                    name: error.name,
                    message: error.message,
                    cause: error.cause ? String(error.cause) : undefined,
                    code: errorWithCode.code,
                    domain: domain || undefined,
                    errorType: isNetworkError ? (error.message.toLowerCase().includes('tls') || error.message.toLowerCase().includes('ssl') ? 'TLS/SSL' : 'Network') : 'Unknown',
                };
                console.error(`[downloadFile] Failed to download ${urlDisplay} after ${attempt} attempt(s):`, errorDetails);
                
                // Provide more specific error message
                const errorTypeLabel = errorDetails.errorType === 'TLS/SSL' ? 'TLS/SSL connection' : errorDetails.errorType === 'Network' ? 'Network' : 'Download';
                throw new Error(`Failed to download after ${attempt} attempt(s): ${errorTypeLabel} error - ${error.message}`);
            }

            throw error;
        }
    };

    return downloadWithRetry(1);
}

// ============================================================================
// Video Download Helpers
// ============================================================================

/**
 * Download Yunwu video via API content endpoint
 */
async function downloadYunwuVideo(
    taskId: string,
    localPath: string
): Promise<void> {
    console.log(`[Download] Downloading Yunwu video via API content endpoint using taskId: ${taskId}`);
    
    const yunwuClient = new YunwuClient();
    const videoBuffer = await yunwuClient.downloadVideoContent(taskId);
    fs.writeFileSync(localPath, videoBuffer);
    console.log(`[Download] Successfully downloaded Yunwu video via API content endpoint`);
}

/**
 * Download non-Yunwu video using standard download logic
 */
async function downloadStandardVideo(
    remoteUrl: string,
    localPath: string
): Promise<void> {
    let headers: Record<string, string> | undefined;
    
    if (isGPTProtoContentUrl(remoteUrl)) {
        const apiKey = process.env.GPTPROTO_API_KEY;
        if (apiKey) {
            headers = { 'Authorization': apiKey };
            console.log(`[Download] Using GPTProto authorization for /content endpoint`);
        }
    }

    await downloadFile(remoteUrl, localPath, headers, { timeoutMs: 300000 }); // 5 minutes for video files
}

/**
 * Validate downloaded video file
 */
function validateDownloadedVideo(localPath: string, panelId: string): boolean {
    if (!fs.existsSync(localPath)) {
        console.error(`[Download] File was not created at ${localPath} for panel ${panelId}`);
        return false;
    }

    const stats = fs.statSync(localPath);
    
    if (stats.size === 0) {
        console.error(`[Download] Downloaded file is empty (0 bytes) for panel ${panelId}`);
        fs.unlinkSync(localPath);
        return false;
    }

    // Verify it's a valid video file by checking minimum size (at least 1KB)
    if (stats.size < 1024) {
        console.error(`[Download] Downloaded file is too small (${stats.size} bytes), likely not a valid video`);
        fs.unlinkSync(localPath);
        return false;
    }

    console.log(`[Download] Successfully saved video to ${localPath} (${stats.size} bytes) for panel ${panelId}`);
    return true;
}

/**
 * Clean up partial download file
 */
function cleanupPartialDownload(localPath: string): void {
    if (fs.existsSync(localPath)) {
        try {
            fs.unlinkSync(localPath);
            console.log(`[Download] Cleaned up partial download at ${localPath}`);
        } catch (cleanupErr) {
            console.warn(`[Download] Failed to cleanup partial download:`, cleanupErr);
        }
    }
}

/**
 * Downloads a remote episode video to permanent local storage
 * Returns both local file path and public URL path
 */
export async function downloadEpisodeVideo(
    remoteUrl: string,
    episodeId: string,
    panelId: string,
    options?: { taskId?: string; model?: string }
): Promise<{ localPath: string; publicPath: string } | null> {
    const { getStorageVideoPath } = await import("@/lib/config/server");
    const videoStoragePath = getStorageVideoPath();
    const videoDir = path.join(process.cwd(), videoStoragePath, "generated", episodeId);
    ensureDirectoryExists(videoDir);

    const timestamp = Date.now();
    const filename = `${panelId}_${timestamp}.mp4`;
    const localPath = path.join(videoDir, filename);

    console.log(`[Download] Downloading video from ${remoteUrl.substring(0, 50)}...`);

    try {
        // Handle Yunwu URLs
        if (isYunwuUrl(remoteUrl)) {
            if (!options?.taskId) {
                throw new Error(`Yunwu video URL requires taskId for API download. URL: ${remoteUrl.substring(0, 50)}...`);
            }
            await downloadYunwuVideo(options.taskId, localPath);
        } else {
            // Handle other URLs (GPTProto, etc.)
            await downloadStandardVideo(remoteUrl, localPath);
        }

        // Validate downloaded file
        if (!validateDownloadedVideo(localPath, panelId)) {
            cleanupPartialDownload(localPath);
            return null;
        }

        // Calculate public URL path (remove 'public/' prefix from storage path)
        const publicPath = videoStoragePath.replace(/^public\/?/, '');
        const relativePath = `/${publicPath}/generated/${episodeId}/${filename}`;
        return { localPath, publicPath: relativePath };
    } catch (err) {
        const errorMessage = err instanceof Error ? err.message : String(err);
        console.error(`[Download] Failed to download video for panel ${panelId} from ${remoteUrl}:`, errorMessage);

        cleanupPartialDownload(localPath);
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
/**
 * Clean up old export files and directories
 * Removes exports older than maxAgeMs (default: 1 hour)
 * @param exportsDir Directory containing exports
 * @param maxAgeMs Maximum age in milliseconds (default: 1 hour)
 * @returns Number of items cleaned up
 */
export function cleanupOldExports(
    exportsDir: string,
    maxAgeMs: number = 60 * 60 * 1000
): number {
    let cleanedCount = 0;
    try {
        if (!fs.existsSync(exportsDir)) return cleanedCount;

        const now = Date.now();
        const entries = fs.readdirSync(exportsDir, { withFileTypes: true });

        for (const entry of entries) {
            const entryPath = path.join(exportsDir, entry.name);
            try {
                const stats = fs.statSync(entryPath);

                if (now - stats.mtimeMs > maxAgeMs) {
                    if (entry.isDirectory()) {
                        fs.rmSync(entryPath, { recursive: true, force: true });
                    } else {
                        fs.unlinkSync(entryPath);
                    }
                    cleanedCount++;
                }
            } catch (entryError) {
                // Log but continue with other entries
                console.warn(`[Cleanup] Failed to process ${entryPath}:`, entryError);
            }
        }
    } catch (error) {
        console.error("[Cleanup] Error cleaning up exports:", error);
    }
    return cleanedCount;
}

/**
 * Get sanitized episode name for file naming (ASCII only for cross-platform compatibility)
 */
export function sanitizeEpisodeName(name: string): string {
    const sanitized = name
        .replace(/[^a-zA-Z0-9]/g, "_")
        .replace(/_+/g, "_")
        .substring(0, 30);

    if (!sanitized || sanitized === "_") {
        return `episode_${Date.now()}`;
    }
    return sanitized;
}
