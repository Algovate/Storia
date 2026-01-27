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
        // Also fetch defaultForm to attach image to it
        const character = await prisma.character.findFirst({
            where: { id: charId, episodeId },
            include: {
                defaultForm: true
            } as any,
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

        // Ensure default form exists
        let formId = character.defaultFormId;
        if (!formId) {
            // Create default form if missing (should be rare)
            const newForm = await prisma.characterForm.create({
                data: {
                    characterId: character.id,
                    name: "默认形态",
                    description: "初始形态",
                    appearance: character.appearance,
                    clothing: character.clothing,
                    colors: character.colors,
                    order: 0,
                }
            });
            formId = newForm.id;
            await prisma.character.update({
                where: { id: character.id },
                data: { defaultFormId: formId } as any
            });
        }

        // Update default form with the new image
        // Default to faceSheetImageUrl for generic upload
        const updateData: any = {
            faceSheetImageUrl: imageUrl
        };

        await prisma.characterForm.update({
            where: { id: formId! },
            data: updateData
        });

        const newImage = { id: formId, imageUrl, thumbnailUrl, isConfirmed: true }; // Mock response object

        // Check if all characters now have confirmed images to update episode status
        // Since we just confirmed one for this character, we only need to check OTHER characters
        const allCharacters = await prisma.character.findMany({
            where: { episodeId },
            include: {
                defaultForm: true
            } as any,
        });

        const allConfirmed = allCharacters.every(c => {
            const f = c.defaultForm as any;
            return f && (f.faceSheetImageUrl || f.threeViewImageUrl || f.actionPoseImageUrl || f.outfitDesignImageUrl || f.itemDesignImageUrl);
        });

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
