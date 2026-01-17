import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { saveImageToFile, generateThumbnail, deletePublicFile } from "@/lib/image/operations";
import {
    getEpisodeId,
    handleApiError,
    successResponse,
    notFoundResponse,
    badRequestResponse,
} from "@/lib/api/utils";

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

// POST /api/episodes/[id]/items/[itemId]/image - Upload image from file
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; itemId: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);
        const { itemId } = await params;

        // Verify episode exists
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }

        // Verify item exists and belongs to episode
        const item = await prisma.episodeItem.findFirst({
            where: { id: itemId, episodeId },
        });

        if (!item) {
            return notFoundResponse("EpisodeItem");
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
        const filename = `item_${itemId}_${timestamp}.png`;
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
        const updated = await prisma.episodeItem.update({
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
            message: "Item image uploaded successfully",
        });
    } catch (error) {
        return handleApiError(error, "upload item image");
    }
}

// PATCH /api/episodes/[id]/items/[itemId]/image - Set image from URL
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; itemId: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);
        const { itemId } = await params;

        // Verify episode exists
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }

        // Verify item exists and belongs to episode
        const item = await prisma.episodeItem.findFirst({
            where: { id: itemId, episodeId },
        });

        if (!item) {
            return notFoundResponse("EpisodeItem");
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
        const updated = await prisma.episodeItem.update({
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
            message: "Item image updated successfully",
        });
    } catch (error) {
        return handleApiError(error, "update item image");
    }
}

// DELETE /api/episodes/[id]/items/[itemId]/image - Delete image
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; itemId: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);
        const { itemId } = await params;

        // Verify episode exists
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }

        // Verify item exists and belongs to episode
        const item = await prisma.episodeItem.findFirst({
            where: { id: itemId, episodeId },
        });

        if (!item) {
            return notFoundResponse("EpisodeItem");
        }

        // Delete image files
        await safeDeleteItemImageFiles(item.imageUrl, item.thumbnailUrl);

        // Update item to remove image URLs
        await prisma.episodeItem.update({
            where: { id: itemId },
            data: {
                imageUrl: null,
                thumbnailUrl: null,
                isConfirmed: false,
            },
        });

        return successResponse({ message: "Item image deleted successfully" });
    } catch (error) {
        return handleApiError(error, "delete item image");
    }
}
