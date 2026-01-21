import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { saveImageToFile, generateThumbnail } from "@/lib/image/operations";
import {
    getEpisodeId,
    handleApiError,
    successResponse,
    notFoundResponse,
    badRequestResponse,
} from "@/lib/api/utils";
import { referenceImagesQuery } from "@/lib/infra/queryBuilders";

// POST /api/episodes/[id]/characters/[charId]/image - Upload character reference image
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);
        const { charId } = await params;

        // Verify episode exists
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }

        // Verify character exists and belongs to episode
        const character = await prisma.character.findFirst({
            where: { id: charId, episodeId },
            include: { referenceImages: referenceImagesQuery() },
        });

        if (!character) {
            return notFoundResponse("Character");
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

        // Save main image
        const timestamp = Date.now();
        const filename = `char_${charId}_${timestamp}.png`;
        const imageUrl = await saveImageToFile(base64Data, filename, "public/images");

        // Generate thumbnail
        const thumbnailUrl = await generateThumbnail(
            base64Data,
            filename,
            "public/images",
            400,
            300
        );

        // Transaction to update reference images:
        // 1. Unconfirm all existing images
        // 2. Create new confirmed image
        const newImage = await prisma.$transaction(async (tx) => {
            // Unconfirm all others
            await tx.referenceImage.updateMany({
                where: { characterId: charId },
                data: { isConfirmed: false },
            });

            // Create new reference image
            return tx.referenceImage.create({
                data: {
                    characterId: charId,
                    imageUrl,
                    thumbnailUrl,
                    imageType: "uploaded", // Mark as uploaded
                    isConfirmed: true,
                },
            });
        });

        // Check if all characters now have confirmed images to update episode status
        // Since we just confirmed one for this character, we only need to check OTHER characters
        const allCharacters = await prisma.character.findMany({
            where: { episodeId },
            include: { referenceImages: referenceImagesQuery() },
        });

        const allConfirmed = allCharacters.every(c =>
            c.referenceImages.some(img => img.isConfirmed)
        );

        if (allConfirmed) {
            await prisma.episode.update({
                where: { id: episodeId },
                data: { status: "REF_READY" },
            });
        }

        return successResponse({
            imageUrl: newImage.imageUrl,
            thumbnailUrl: newImage.thumbnailUrl,
            referenceImage: newImage,
            message: "Character image uploaded successfully",
        });
    } catch (error) {
        return handleApiError(error, "upload character image");
    }
}
