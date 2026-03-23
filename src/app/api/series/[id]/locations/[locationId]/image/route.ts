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

// POST /api/series/[id]/locations/[locationId]/image - Upload image from file
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; locationId: string }> }
) {
    try {
        const { id: seriesId, locationId } = await params;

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

        // Verify location exists and belongs to series
        const location = await prisma.seriesLocation.findFirst({
            where: { id: locationId, seriesId },
        });

        if (!location) {
            return notFoundResponse("SeriesLocation");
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
        const filename = `series_location_${locationId}_${timestamp}.png`;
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
        const updated = await prisma.seriesLocation.update({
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
            message: "Series location image uploaded successfully",
        });
    } catch (error) {
        return handleApiError(error, "upload series location image");
    }
}

// PATCH /api/series/[id]/locations/[locationId]/image - Set image from URL
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; locationId: string }> }
) {
    try {
        const { id: seriesId, locationId } = await params;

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

        // Verify location exists and belongs to series
        const location = await prisma.seriesLocation.findFirst({
            where: { id: locationId, seriesId },
        });

        if (!location) {
            return notFoundResponse("SeriesLocation");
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
        const updated = await prisma.seriesLocation.update({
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
            message: "Series location image updated successfully",
        });
    } catch (error) {
        return handleApiError(error, "update series location image");
    }
}

// DELETE /api/series/[id]/locations/[locationId]/image - Delete image
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; locationId: string }> }
) {
    try {
        const { id: seriesId, locationId } = await params;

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

        // Verify location exists and belongs to series
        const location = await prisma.seriesLocation.findFirst({
            where: { id: locationId, seriesId },
        });

        if (!location) {
            return notFoundResponse("SeriesLocation");
        }

        // Delete image files
        await safeDeleteLocationImageFiles(location.imageUrl, location.thumbnailUrl);

        // Update location to remove image URLs
        await prisma.seriesLocation.update({
            where: { id: locationId },
            data: {
                imageUrl: null,
                thumbnailUrl: null,
                isConfirmed: false,
            },
        });

        return successResponse({ message: "Series location image deleted successfully" });
    } catch (error) {
        return handleApiError(error, "delete series location image");
    }
}
