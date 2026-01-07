/**
 * Image file operations
 * Handles saving images and generating thumbnails
 */

import * as fs from "node:fs/promises";
import * as path from "node:path";
import sharp from "sharp";

function resolvePublicPath(publicUrl: string): string | null {
    const publicRoot = path.resolve(process.cwd(), "public");
    const resolvedPath = path.resolve(publicRoot, publicUrl.replace(/^\/+/, ""));
    const relative = path.relative(publicRoot, resolvedPath);

    if (relative.startsWith("..") || path.isAbsolute(relative)) {
        return null;
    }

    return resolvedPath;
}

/**
 * Load a public image URL as base64.
 */
export async function loadPublicImageAsBase64(imageUrl: string): Promise<string | undefined> {
    if (!imageUrl?.startsWith("/")) return undefined;
    try {
        const filePath = resolvePublicPath(imageUrl);
        if (!filePath) return undefined;
        const data = await fs.readFile(filePath);
        return data.toString("base64");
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
    height: number = 500
): Promise<string> {
    const fullDir = path.join(process.cwd(), directory);
    await fs.mkdir(fullDir, { recursive: true });

    const parsedName = path.parse(filename).name;
    const thumbnailFilename = `${parsedName}_thumb.png`;
    const filePath = path.join(fullDir, thumbnailFilename);
    const buffer = Buffer.from(imageData, "base64");

    await sharp(buffer)
        .resize(width, height, {
            fit: "contain",
            background: { r: 255, g: 255, b: 255, alpha: 1 },
        })
        .png()
        .toFile(filePath);

    return `/${directory.replace("public/", "")}/${thumbnailFilename}`;
}
