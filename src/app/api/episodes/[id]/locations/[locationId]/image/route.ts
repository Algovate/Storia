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

// Helper function to safely delete location image files
async function safeDeleteLocationImageFiles(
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
        console.error("Failed to delete location image files:", error);
    }
}

// POST /api/episodes/[id]/locations/[locationId]/image - Upload image from file
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; locationId: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);
        const { locationId } = await params;

        // Verify episode exists
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }

        // Verify location exists and belongs to episode
        const location = await prisma.episodeLocation.findFirst({
            where: { id: locationId, episodeId },
        });

        if (!location) {
            return notFoundResponse("EpisodeLocation");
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
        await safeDeleteLocationImageFiles(location.imageUrl, location.thumbnailUrl);

        // Save main image
        const timestamp = Date.now();
        const filename = `location_${locationId}_${timestamp}.png`;
        const imageUrl = await saveImageToFile(base64Data, filename, "public/images");

        // Generate thumbnail
        const thumbnailUrl = await generateThumbnail(
            base64Data,
            filename,
            "public/images",
            400,
            300
        );

        // Update location with new image URLs
        const updated = await prisma.episodeLocation.update({
            where: { id: locationId },
            data: {
                imageUrl,
                thumbnailUrl,
                isConfirmed: true,
            },
        });

        return successResponse({
            imageUrl: updated.imageUrl,
            thumbnailUrl: updated.thumbnailUrl,
            message: "Location image uploaded successfully",
        });
    } catch (error) {
        return handleApiError(error, "upload location image");
    }
}

// PATCH /api/episodes/[id]/locations/[locationId]/image - Set image from URL
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; locationId: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);
        const { locationId } = await params;

        // Verify episode exists
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }

        // Verify location exists and belongs to episode
        const location = await prisma.episodeLocation.findFirst({
            where: { id: locationId, episodeId },
        });

        if (!location) {
            return notFoundResponse("EpisodeLocation");
        }

        const body = await request.json();
        const { imageUrl } = body;

        if (!imageUrl || typeof imageUrl !== "string") {
            return badRequestResponse("imageUrl is required");
        }

        // Delete old images if setting new URL
        if (location.imageUrl && location.imageUrl !== imageUrl) {
            await safeDeleteLocationImageFiles(location.imageUrl, location.thumbnailUrl);
        }

        // Update location with new image URL
        const updated = await prisma.episodeLocation.update({
            where: { id: locationId },
            data: {
                imageUrl,
                thumbnailUrl: null, // URL images don't have thumbnails by default
                isConfirmed: true,
            },
        });

        return successResponse({
            imageUrl: updated.imageUrl,
            thumbnailUrl: updated.thumbnailUrl,
            message: "Location image updated successfully",
        });
    } catch (error) {
        return handleApiError(error, "update location image");
    }
}

// DELETE /api/episodes/[id]/locations/[locationId]/image - Delete image
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; locationId: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);
        const { locationId } = await params;

        // Verify episode exists
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }

        // Verify location exists and belongs to episode
        const location = await prisma.episodeLocation.findFirst({
            where: { id: locationId, episodeId },
        });

        if (!location) {
            return notFoundResponse("EpisodeLocation");
        }

        // Delete image files
        await safeDeleteLocationImageFiles(location.imageUrl, location.thumbnailUrl);

        // Update location to remove image URLs
        await prisma.episodeLocation.update({
            where: { id: locationId },
            data: {
                imageUrl: null,
                thumbnailUrl: null,
                isConfirmed: false,
            },
        });

        return successResponse({ message: "Location image deleted successfully" });
    } catch (error) {
        return handleApiError(error, "delete location image");
    }
}
