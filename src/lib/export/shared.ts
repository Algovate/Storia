import type { Prisma } from "@prisma/client";
import * as path from "node:path";
import * as fs from "node:fs";
import { getStorageExportsPath } from "@/lib/config/server";
import type { ExportFormat } from "@/lib/config/constants";

// Re-export ExportFormat for convenience
export type { ExportFormat };

/**
 * Export task metadata interface
 */
export interface ExportTaskMetadata {
    format?: ExportFormat;
    width?: number;
    height?: number;
    panelIds?: string[];
    episodeName?: string;
    videoCount?: number;
}

/**
 * Build Prisma where clause for panel filtering based on export format
 * @param format Export format
 * @param panelIds Optional array of panel IDs to filter
 * @returns Prisma PanelWhereInput
 */
export function buildPanelWhereClause(
    format: ExportFormat,
    panelIds?: string[] | null
): Prisma.PanelWhereInput {
    let panelWhere: Prisma.PanelWhereInput;

    switch (format) {
        case "video-full":
            panelWhere = {
                OR: [
                    { imageUrl: { not: null } },
                    { videoUrl: { not: null } },
                    { aiVideoUrl: { not: null } },
                ],
            };
            break;
        case "audio-zip":
            panelWhere = { audioUrl: { not: null } };
            break;
        case "video-zip":
            panelWhere = { videoUrl: { not: null } };
            break;
        case "webtoon":
        case "capcut":
        case "png":
        default:
            // webtoon, capcut, png require images
            panelWhere = { imageUrl: { not: null } };
            break;
    }

    // Add panelIds filter if provided
    if (panelIds && Array.isArray(panelIds) && panelIds.length > 0) {
        panelWhere = {
            AND: [
                panelWhere,
                { id: { in: panelIds } },
            ],
        };
    }

    return panelWhere;
}

/**
 * Calculate public export URL from storage path
 * Removes 'public/' prefix from storage path
 * @param exportsStoragePath Storage path (e.g., "public/exports")
 * @param episodeId Episode ID
 * @param filename Export filename
 * @returns Public URL path
 */
export function getPublicExportUrl(
    exportsStoragePath: string,
    episodeId: string,
    filename: string
): string {
    const publicExportsPath = exportsStoragePath.replace(/^public\/?/, '');
    return `/${publicExportsPath}/${episodeId}/${filename}`;
}

/**
 * Setup export directory and return paths
 * @param episodeId Episode ID
 * @returns Object with base directory, export directory, and storage path
 */
export function setupExportDirectory(episodeId: string): {
    exportsBaseDir: string;
    exportDir: string;
    exportsStoragePath: string;
} {
    const exportsStoragePath = getStorageExportsPath();
    const exportsBaseDir = path.join(process.cwd(), exportsStoragePath);
    const exportDir = path.join(exportsBaseDir, episodeId);

    // Ensure directory exists
    if (!fs.existsSync(exportDir)) {
        fs.mkdirSync(exportDir, { recursive: true });
    }

    return {
        exportsBaseDir,
        exportDir,
        exportsStoragePath,
    };
}

/**
 * Validate export input parameters
 * @param format Export format
 * @param width Image width
 * @param height Image height
 * @param panelIds Optional panel IDs array
 * @returns Validation result with error message if invalid
 */
/**
 * All supported export formats
 */
export const SUPPORTED_EXPORT_FORMATS: readonly ExportFormat[] = [
    "webtoon",
    "capcut",
    "video-full",
    "png",
    "audio-zip",
    "video-zip",
] as const;

export function validateExportInput(
    format: string,
    width?: number,
    height?: number,
    panelIds?: string[] | null
): { valid: boolean; error?: string } {
    if (!SUPPORTED_EXPORT_FORMATS.includes(format as ExportFormat)) {
        return { valid: false, error: `Invalid export format: ${format}` };
    }

    // Validate width/height if provided (for image-based exports)
    if (width !== undefined) {
        if (!Number.isInteger(width) || width < 100 || width > 7680) {
            return { valid: false, error: `Width must be between 100 and 7680 pixels, got ${width}` };
        }
    }

    if (height !== undefined) {
        if (!Number.isInteger(height) || height < 100 || height > 7680) {
            return { valid: false, error: `Height must be between 100 and 7680 pixels, got ${height}` };
        }
    }

    // Validate panelIds format
    if (panelIds !== null && panelIds !== undefined) {
        if (!Array.isArray(panelIds)) {
            return { valid: false, error: "panelIds must be an array" };
        }
        if (panelIds.length === 0) {
            return { valid: false, error: "panelIds array cannot be empty" };
        }
        // Validate each ID is a string
        if (!panelIds.every(id => typeof id === "string" && id.length > 0)) {
            return { valid: false, error: "All panelIds must be non-empty strings" };
        }
    }

    return { valid: true };
}

/**
 * Standard export error messages (English for consistency)
 */
export const ExportErrors = {
    EPISODE_NOT_FOUND: "Episode not found",
    NO_PANELS: "No panels to export",
    NO_VIDEOS: "No videos available for stitching",
    NO_AUDIO: "No audio files available for export",
    INVALID_FORMAT: "Invalid export format",
    VALIDATION_FAILED: "Export validation failed",
    PROCESSING_FAILED: "Export processing failed",
    UNKNOWN_ERROR: "Unknown error occurred during export",
    FILE_TOO_LARGE: "File size exceeds maximum allowed size",
    INSUFFICIENT_DISK_SPACE: "Insufficient disk space for export",
} as const;

/**
 * Maximum file size for individual files in export (100MB)
 */
export const MAX_FILE_SIZE_BYTES = 100 * 1024 * 1024;

/**
 * Maximum total export size (1GB)
 */
export const MAX_EXPORT_SIZE_BYTES = 1024 * 1024 * 1024;

/**
 * Check if file size is within limits
 * @param filePath Path to file
 * @param maxSize Maximum allowed size in bytes
 * @returns Object with valid flag and size info
 */
export function checkFileSize(filePath: string, maxSize: number = MAX_FILE_SIZE_BYTES): {
    valid: boolean;
    size: number;
    maxSize: number;
    error?: string;
} {
    try {
        if (!fs.existsSync(filePath)) {
            return { valid: false, size: 0, maxSize, error: "File does not exist" };
        }
        const stats = fs.statSync(filePath);
        const size = stats.size;
        if (size > maxSize) {
            return {
                valid: false,
                size,
                maxSize,
                error: `File size ${(size / 1024 / 1024).toFixed(2)}MB exceeds maximum ${(maxSize / 1024 / 1024).toFixed(2)}MB`,
            };
        }
        return { valid: true, size, maxSize };
    } catch (error) {
        return {
            valid: false,
            size: 0,
            maxSize,
            error: error instanceof Error ? error.message : "Failed to check file size",
        };
    }
}

/**
 * Check available disk space
 * @param directoryPath Directory to check
 * @param requiredBytes Required bytes
 * @returns Object with sufficient flag and available space info
 */
export function checkDiskSpace(directoryPath: string, requiredBytes: number): {
    sufficient: boolean;
    available?: number;
    required: number;
    error?: string;
} {
    try {
        // Note: statfsSync is not available in standard Node.js fs module
        // This is a platform-specific extension that may not be available
         
        const fsWithStatfs = fs as typeof fs & { statfsSync?: (path: string) => { bavail: number; bsize: number } };
        const stats = fsWithStatfs.statfsSync ? fsWithStatfs.statfsSync(directoryPath) : null;
        
        // statfsSync may not be available on all platforms
        if (!stats) {
            // Fallback: assume sufficient space if we can't check
            console.warn(`[Export] Cannot check disk space on this platform, assuming sufficient space`);
            return { sufficient: true, required: requiredBytes };
        }

        const available = stats.bavail * stats.bsize; // Available blocks * block size
        const sufficient = available >= requiredBytes;

        if (!sufficient) {
            return {
                sufficient: false,
                available,
                required: requiredBytes,
                error: `Insufficient disk space: ${(available / 1024 / 1024).toFixed(2)}MB available, ${(requiredBytes / 1024 / 1024).toFixed(2)}MB required`,
            };
        }

        return { sufficient: true, available, required: requiredBytes };
    } catch (error) {
        // If check fails, log warning but don't block export
        console.warn(`[Export] Failed to check disk space:`, error);
        return { sufficient: true, required: requiredBytes };
    }
}
