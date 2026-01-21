import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { saveImageToFile, generateThumbnail, deletePublicFile } from "@/lib/image/operations";
import {
    handleApiError,
    successResponse,
    notFoundResponse,
    badRequestResponse,
} from "@/lib/api/utils";

// Configure route to handle larger file uploads (up to 50MB)
export const maxDuration = 60; // 60 seconds timeout for large file processing
export const runtime = 'nodejs';

interface StyleReferenceImage {
    imageUrl: string;
    thumbnailUrl?: string | null;
}

// Helper function to parse styleReferenceImages JSON
function parseStyleReferenceImages(imagesJson: string | null): StyleReferenceImage[] {
    if (!imagesJson) return [];
    try {
        return JSON.parse(imagesJson) as StyleReferenceImage[];
    } catch {
        return [];
    }
}

// Helper function to safely delete image files
async function safeDeleteImageFiles(imageUrl: string | null) {
    try {
        if (imageUrl) {
            await deletePublicFile(imageUrl);
        }
    } catch (error) {
        console.error("Failed to delete image file:", error);
    }
}

// GET /api/series/[id]/style-reference/image - Get all style reference images
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: seriesId } = await params;

        const series = await prisma.series.findUnique({
            where: { id: seriesId },
            select: { styleReferenceImages: true },
        });

        if (!series) {
            return notFoundResponse("Series");
        }

        const images = parseStyleReferenceImages(series.styleReferenceImages);

        return successResponse({ images });
    } catch (error) {
        return handleApiError(error, "get style reference images");
    }
}

// POST /api/series/[id]/style-reference/image - Upload new style reference image
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: seriesId } = await params;

        // Verify series exists
        const series = await prisma.series.findUnique({
            where: { id: seriesId },
            select: { styleReferenceImages: true },
        });

        if (!series) {
            return notFoundResponse("Series");
        }

        // Parse FormData with error handling for large files
        let formData: FormData;
        try {
            formData = await request.formData();
        } catch (error) {
            // Check if error is due to body size limit or FormData parsing failure
            const errorMessage = error instanceof Error ? error.message : String(error);
            if (
                error instanceof TypeError ||
                errorMessage.includes("body") ||
                errorMessage.includes("boundary") ||
                errorMessage.includes("FormData")
            ) {
                return badRequestResponse(
                    "文件太大或上传失败。请确保文件小于 50MB，或先压缩图片后再上传。如果问题持续，请联系管理员检查服务器配置。"
                );
            }
            throw error;
        }

        const file = formData.get("file") as File | null;

        if (!file) {
            return badRequestResponse("No file provided");
        }

        // Check file size (50MB limit)
        const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB
        if (file.size > MAX_FILE_SIZE) {
            return badRequestResponse(
                `文件大小超过限制。最大允许 50MB，当前文件大小: ${(file.size / 1024 / 1024).toFixed(2)}MB`
            );
        }

        if (!file.type.startsWith("image/")) {
            return badRequestResponse("File must be an image");
        }

        // Convert file to base64
        const arrayBuffer = await file.arrayBuffer();
        const base64Data = Buffer.from(arrayBuffer).toString("base64");

        // Save main image
        const timestamp = Date.now();
        const filename = `series_style_ref_${seriesId}_${timestamp}.png`;
        const imageUrl = await saveImageToFile(base64Data, filename, "public/images");

        // Generate thumbnail
        const thumbnailUrl = await generateThumbnail(
            base64Data,
            filename,
            "public/images",
            400,
            300
        );

        // Get existing images
        const existingImages = parseStyleReferenceImages(series.styleReferenceImages);

        // Add new image to array
        const newImage: StyleReferenceImage = {
            imageUrl,
            thumbnailUrl,
        };
        const updatedImages = [...existingImages, newImage];

        // Update series with new image array
        await prisma.series.update({
            where: { id: seriesId },
            data: {
                styleReferenceImages: JSON.stringify(updatedImages),
            },
        });

        return successResponse({
            images: updatedImages,
            message: "Style reference image uploaded successfully",
        });
    } catch (error) {
        return handleApiError(error, "upload style reference image");
    }
}

// DELETE /api/series/[id]/style-reference/image - Delete style reference image
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: seriesId } = await params;
        const { searchParams } = new URL(request.url);
        const imageUrl = searchParams.get("imageUrl");
        const indexStr = searchParams.get("index");

        // Verify series exists
        const series = await prisma.series.findUnique({
            where: { id: seriesId },
            select: { styleReferenceImages: true },
        });

        if (!series) {
            return notFoundResponse("Series");
        }

        const existingImages = parseStyleReferenceImages(series.styleReferenceImages);

        if (existingImages.length === 0) {
            return badRequestResponse("No style reference images to delete");
        }

        let imageToDelete: StyleReferenceImage | null = null;
        let deleteIndex = -1;

        if (imageUrl) {
            // Find by imageUrl
            deleteIndex = existingImages.findIndex(img => img.imageUrl === imageUrl);
            if (deleteIndex >= 0) {
                imageToDelete = existingImages[deleteIndex];
            }
        } else if (indexStr !== null) {
            // Find by index
            const index = parseInt(indexStr, 10);
            if (Number.isNaN(index) || index < 0 || index >= existingImages.length) {
                return badRequestResponse("Invalid index");
            }
            deleteIndex = index;
            imageToDelete = existingImages[index];
        } else {
            return badRequestResponse("imageUrl or index parameter is required");
        }

        if (!imageToDelete || deleteIndex < 0) {
            return notFoundResponse("Style reference image");
        }

        // Delete image files
        await safeDeleteImageFiles(imageToDelete.imageUrl);
        if (imageToDelete.thumbnailUrl) {
            await safeDeleteImageFiles(imageToDelete.thumbnailUrl);
        }

        // Remove from array
        const updatedImages = existingImages.filter((_, idx) => idx !== deleteIndex);

        // Update series
        await prisma.series.update({
            where: { id: seriesId },
            data: {
                styleReferenceImages: updatedImages.length > 0 ? JSON.stringify(updatedImages) : null,
            },
        });

        return successResponse({
            images: updatedImages,
            message: "Style reference image deleted successfully",
        });
    } catch (error) {
        return handleApiError(error, "delete style reference image");
    }
}
