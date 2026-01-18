/**
 * Image file operations
 * Handles saving images and generating thumbnails
 */

import * as fs from "node:fs/promises";
import * as path from "node:path";
import sharp from "sharp";

export interface ImageTransformOptions {
    maxWidth?: number;
    maxHeight?: number;
    format?: "jpeg" | "png";
    quality?: number;
}

export interface Base64ImageResult {
    data: string;
    mimeType: string;
}

function resolvePublicPath(publicUrl: string): string | null {
    const publicRoot = path.resolve(process.cwd(), "public");
    const resolvedPath = path.resolve(publicRoot, publicUrl.replace(/^\/+/, ""));
    const relative = path.relative(publicRoot, resolvedPath);

    if (relative.startsWith("..") || path.isAbsolute(relative)) {
        return null;
    }

    return resolvedPath;
}

function inferMimeType(filePath: string): string {
    const ext = path.extname(filePath).toLowerCase();
    if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
    if (ext === ".png") return "image/png";
    if (ext === ".webp") return "image/webp";
    return "image/png";
}

/**
 * Load a public image URL as base64.
 */
export async function loadPublicImageAsBase64(imageUrl: string): Promise<string | undefined> {
    if (!imageUrl?.startsWith("/")) return undefined;
    
    const filePath = resolvePublicPath(imageUrl);
    if (!filePath) {
        console.error(`[loadPublicImageAsBase64] Invalid path resolution for URL: ${imageUrl}`);
        return undefined;
    }
    
    try {
        const data = await fs.readFile(filePath);
        return data.toString("base64");
    } catch (error) {
        const err = error as NodeJS.ErrnoException;
        const errorCode = err.code || 'UNKNOWN';
        const errorMessage = err.message || String(error);
        
        // Provide more meaningful feedback for missing files
        if (errorCode === 'ENOENT') {
            console.warn(`[loadPublicImageAsBase64] Image file not found (data inconsistency detected):
  • Database reference: ${imageUrl}
  • Expected file path: ${filePath}
  • Issue: Database has imageUrl but file doesn't exist on disk
  
  Possible causes:
  - File was manually deleted or removed by cleanup scripts
  - Database was updated but file save operation failed
  - Filesystem was cleared without updating database
  
  Impact: Generation will continue without this reference image.
  This may affect visual consistency between panels if loading a previous panel image.
  
  Recommended actions:
  1. Check if the image was moved or renamed
  2. Regenerate the missing image if needed
  3. Or update the database to remove the orphaned imageUrl reference`);
        } else {
            console.error(`[loadPublicImageAsBase64] Failed to load image:
  URL: ${imageUrl}
  Resolved path: ${filePath}
  Error: ${errorMessage} (${errorCode})`);
        }
        return undefined;
    }
}

/**
 * Load a public image URL as base64 with optional resize/format conversion.
 */
export async function loadPublicImageAsBase64WithTransform(
    imageUrl: string,
    options?: ImageTransformOptions
): Promise<Base64ImageResult | undefined> {
    if (!imageUrl?.startsWith("/")) return undefined;
    try {
        const filePath = resolvePublicPath(imageUrl);
        if (!filePath) return undefined;
        const buffer = await fs.readFile(filePath);
        const baseResult: Base64ImageResult = {
            data: buffer.toString("base64"),
            mimeType: inferMimeType(filePath),
        };

        const hasResize = Boolean(options?.maxWidth || options?.maxHeight);
        const format = options?.format;
        if (!hasResize && !format) {
            return baseResult;
        }

        let pipeline = sharp(buffer);
        if (hasResize) {
            pipeline = pipeline.resize({
                width: options?.maxWidth,
                height: options?.maxHeight,
                fit: "inside",
                withoutEnlargement: true,
            });
        }

        if (format === "jpeg") {
            const quality = typeof options?.quality === "number" ? options.quality : 75;
            const output = await pipeline.jpeg({ quality, mozjpeg: true }).toBuffer();
            return { data: output.toString("base64"), mimeType: "image/jpeg" };
        }

        if (format === "png") {
            const output = await pipeline.png().toBuffer();
            return { data: output.toString("base64"), mimeType: "image/png" };
        }

        const output = await pipeline.toBuffer();
        return { data: output.toString("base64"), mimeType: baseResult.mimeType };
    } catch {
        return undefined;
    }
}

/**
 * Delete a file referenced by a public URL.
 */
export async function deletePublicFile(publicUrl: string | null): Promise<void> {
    if (!publicUrl?.startsWith("/")) return;
    const filePath = resolvePublicPath(publicUrl);
    if (!filePath) return;
    try {
        await fs.unlink(filePath);
    } catch (error) {
        const err = error as NodeJS.ErrnoException;
        if (err.code !== "ENOENT") {
            throw error;
        }
    }
}

/**
 * Convert an image URL path (as returned by saveImageToFile) to the actual file system path.
 * This handles the fact that saveImageToFile returns URLs without the "public/" prefix
 * even though files are saved in the "public/" directory.
 */
export function getImageFilePath(imageUrl: string): string {
    // Image URLs are in the format /images/filename.png
    // But files are actually stored in public/images/filename.png
    const urlPath = imageUrl.replace(/^\//, "");
    return path.resolve(process.cwd(), "public", urlPath);
}

/**
 * Save base64 image to file and return URL path
 */
export async function saveImageToFile(
    imageData: string,
    filename: string,
    directory: string = "public/images"
): Promise<string> {
    const fullDir = path.join(process.cwd(), directory);
    await fs.mkdir(fullDir, { recursive: true });

    const filePath = path.join(fullDir, filename);
    const buffer = Buffer.from(imageData, "base64");
    await fs.writeFile(filePath, buffer);

    return `/${directory.replace("public/", "")}/${filename}`;
}

/**
 * Generate thumbnail from base64 image data
 */
export async function generateThumbnail(
    imageData: string,
    filename: string,
    directory: string = "public/images",
    width: number = 400,
    height: number = 300  // Default to 16:9 aspect ratio for horizontal display
): Promise<string> {
    const fullDir = path.join(process.cwd(), directory);
    await fs.mkdir(fullDir, { recursive: true });

    const parsedName = path.parse(filename).name;
    const thumbnailFilename = `${parsedName}_thumb.png`;
    const filePath = path.join(fullDir, thumbnailFilename);
    const buffer = Buffer.from(imageData, "base64");

    await sharp(buffer)
        .resize(width, height, {
            fit: "cover", // Use cover to fill the entire thumbnail area without white borders
            position: "center", // Center the image when cropping
        })
        .png()
        .toFile(filePath);

    return `/${directory.replace("public/", "")}/${thumbnailFilename}`;
}
