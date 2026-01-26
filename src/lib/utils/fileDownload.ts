/**
 * Utility functions for file downloads
 */

/**
 * Extract filename from URL path (last path segment).
 * Used when triggering downloads from same-origin export URLs.
 */
function filenameFromUrl(url: string): string {
    try {
        const pathname = url.startsWith("http") ? new URL(url).pathname : url.split("?")[0];
        const segment = pathname.split("/").filter(Boolean).pop();
        return segment || "download";
    } catch {
        return "download";
    }
}

/**
 * Trigger a file download from a URL (same-origin).
 * Creates a temporary <a download> element, clicks it, then removes it.
 *
 * @param url - The URL to download (e.g. /exports/{episodeId}/{name}_capcut.zip)
 * @param filename - Optional filename; defaults to last path segment of url
 */
export function downloadFromUrl(url: string, filename?: string): void {
    if (!url) {
        console.warn("[downloadFromUrl] URL is empty, skipping");
        return;
    }
    const a = document.createElement("a");
    a.href = url;
    a.download = filename ?? filenameFromUrl(url);
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
}

/**
 * Download text content as a file
 *
 * @param content - The text content to download
 * @param filename - The filename for the downloaded file
 * @param mimeType - The MIME type (default: "text/plain;charset=utf-8")
 */
export function downloadTextFile(
    content: string,
    filename: string,
    mimeType: string = "text/plain;charset=utf-8"
): void {
    if (!content) {
        console.warn("[downloadTextFile] Content is empty, skipping download");
        return;
    }

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}
