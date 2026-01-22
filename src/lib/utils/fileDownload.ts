/**
 * Utility functions for file downloads
 */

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
