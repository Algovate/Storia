/**
 * Image file operations
 * Handles saving images and generating thumbnails
 */

import * as fs from "node:fs/promises";
import * as path from "node:path";
import sharp from "sharp";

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
