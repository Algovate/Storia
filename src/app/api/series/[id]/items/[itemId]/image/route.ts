import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { saveImageToFile, generateThumbnail, deletePublicFile } from "@/lib/image/operations";
import {
    handleApiError,
    successResponse,
    notFoundResponse,
    badRequestResponse,
} from "@/lib/api/utils";
import { requireSeriesOwnership } from "@/lib/auth/utils";

// Helper function to safely delete item image files
async function safeDeleteItemImageFiles(
    imageUrl: string | null,
    thumbnailUrl: string | null
) {
    try {
        if (imageUrl) {
            await deletePublicFile(imageUrl);
        }
        if (thumbnailUrl) {
            await deletePublicFile(thumbnailUrl);
        }
    } catch (error) {
        console.error("Failed to delete item image files:", error);
    }
}

// POST /api/series/[id]/items/[itemId]/image - Upload image from file
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; itemId: string }> }
) {
    try {
        const { id: seriesId, itemId } = await params;

        // Check ownership
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof NextResponse) return authResult;

        // Verify series exists
        const series = await prisma.series.findUnique({
            where: { id: seriesId },
        });

        if (!series) {
            return notFoundResponse("Series");
        }

        // Verify item exists and belongs to series
        const item = await prisma.seriesItem.findFirst({
            where: { id: itemId, seriesId },
        });

        if (!item) {
            return notFoundResponse("SeriesItem");
        }

        const formData = await request.formData();
        const file = formData.get("file") as File | null;

        if (!file) {
            return badRequestResponse("No file provided");
        }

        if (!file.type.startsWith("image/")) {
            return badRequestResponse("File must be an image");
        }

        // Convert file to base64
        const arrayBuffer = await file.arrayBuffer();
        const base64Data = Buffer.from(arrayBuffer).toString("base64");

        // Delete old images
        await safeDeleteItemImageFiles(item.imageUrl, item.thumbnailUrl);

        // Save main image
        const timestamp = Date.now();
        const filename = `series_item_${itemId}_${timestamp}.png`;
        const imageUrl = await saveImageToFile(base64Data, filename, "public/images");

        // Generate thumbnail
        const thumbnailUrl = await generateThumbnail(
            base64Data,
            filename,
            "public/images",
            400,
            300
        );

        // Update item with new image URLs
        const updated = await prisma.seriesItem.update({
            where: { id: itemId },
            data: {
                imageUrl,
                thumbnailUrl,
                isConfirmed: true,
            },
        });

        return successResponse({
            imageUrl: updated.imageUrl,
            thumbnailUrl: updated.thumbnailUrl,
            message: "Series item image uploaded successfully",
        });
    } catch (error) {
        return handleApiError(error, "upload series item image");
    }
}

// PATCH /api/series/[id]/items/[itemId]/image - Set image from URL
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; itemId: string }> }
) {
    try {
        const { id: seriesId, itemId } = await params;

        // Verify series exists
        const series = await prisma.series.findUnique({
            where: { id: seriesId },
        });

        if (!series) {
            return notFoundResponse("Series");
        }

        // Verify item exists and belongs to series
        const item = await prisma.seriesItem.findFirst({
            where: { id: itemId, seriesId },
        });

        if (!item) {
            return notFoundResponse("SeriesItem");
        }

        const body = await request.json();
        const { imageUrl } = body;

        if (!imageUrl || typeof imageUrl !== "string") {
            return badRequestResponse("imageUrl is required");
        }

        // Delete old images if setting new URL
        if (item.imageUrl && item.imageUrl !== imageUrl) {
            await safeDeleteItemImageFiles(item.imageUrl, item.thumbnailUrl);
        }

        // Update item with new image URL
        const updated = await prisma.seriesItem.update({
            where: { id: itemId },
            data: {
                imageUrl,
                thumbnailUrl: null, // URL images don't have thumbnails by default
                isConfirmed: true,
            },
        });

        return successResponse({
            imageUrl: updated.imageUrl,
            thumbnailUrl: updated.thumbnailUrl,
            message: "Series item image updated successfully",
        });
    } catch (error) {
        return handleApiError(error, "update series item image");
    }
}

// DELETE /api/series/[id]/items/[itemId]/image - Delete image
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; itemId: string }> }
) {
    try {
        const { id: seriesId, itemId } = await params;

        // Verify series exists
        const series = await prisma.series.findUnique({
            where: { id: seriesId },
        });

        if (!series) {
            return notFoundResponse("Series");
        }

        // Verify item exists and belongs to series
        const item = await prisma.seriesItem.findFirst({
            where: { id: itemId, seriesId },
        });

        if (!item) {
            return notFoundResponse("SeriesItem");
        }

        // Delete image files
        await safeDeleteItemImageFiles(item.imageUrl, item.thumbnailUrl);

        // Update item to remove image URLs
        await prisma.seriesItem.update({
            where: { id: itemId },
            data: {
                imageUrl: null,
                thumbnailUrl: null,
                isConfirmed: false,
            },
        });

        return successResponse({ message: "Series item image deleted successfully" });
    } catch (error) {
        return handleApiError(error, "delete series item image");
    }
}
