import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { saveImageToFile, generateThumbnail } from "@/lib/image/operations";
import {
    getRouteParams,
    handleApiError,
    successResponse,
    notFoundResponse,
    badRequestResponse,
} from "@/lib/api/utils";
import { requireEpisodeOwnership } from "@/lib/auth/utils";

// Mapping from client imageType to characterForm field name
const typeToFieldMap: Record<string, string> = {
    three_view: "threeViewImageUrl",
    sheet: "faceSheetImageUrl",
    item_design: "itemDesignImageUrl",
    action_pose: "actionPoseImageUrl",
    outfit_design: "outfitDesignImageUrl",
};

// POST /api/episodes/[id]/characters/[charId]/forms/[formId]/reference-images
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string; formId: string }> }
) {
    try {
        const { id: episodeId, charId, formId } = await getRouteParams(params);

        // Check episode ownership
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof Response) return authResult;

        // Verify character exists and belongs to episode
        const character = await prisma.character.findFirst({
            where: { id: charId, episodeId },
        });

        if (!character) {
            return notFoundResponse("Character");
        }

        // Verify form exists and belongs to character
        const form = await prisma.characterForm.findFirst({
            where: { id: formId, characterId: charId },
        });

        if (!form) {
            return notFoundResponse("Character form");
        }

        const formData = await request.formData();
        const file = formData.get("file") as File | null;
        const imageType = formData.get("imageType") as string | null;

        if (!file) {
            return badRequestResponse("No file provided");
        }

        if (!imageType || !typeToFieldMap[imageType]) {
            return badRequestResponse(`Invalid or missing imageType: ${imageType}`);
        }

        if (!file.type.startsWith("image/")) {
            return badRequestResponse("File must be an image");
        }

        const fieldName = typeToFieldMap[imageType];

        // Convert file to base64
        const arrayBuffer = await file.arrayBuffer();
        const base64Data = Buffer.from(arrayBuffer).toString("base64");

        // Save main image
        const timestamp = Date.now();
        const filename = `char_${charId}_form_${formId}_${imageType}_${timestamp}.png`;
        const imageUrl = await saveImageToFile(base64Data, filename, "public/images");

        // Generate thumbnail
        const thumbnailUrl = await generateThumbnail(
            base64Data,
            filename,
            "public/images",
            400,
            300
        );

        // Update the form
        await prisma.characterForm.update({
            where: { id: formId },
            data: {
                [fieldName]: imageUrl
            }
        });

        // Update episode status if all characters have references
        const allCharacters = await prisma.character.findMany({
            where: { episodeId },
            include: {
                defaultForm: true
            }
        });

        const allConfirmed = allCharacters.every(c => {
            const f = c.defaultForm;
            return f && (
                f.faceSheetImageUrl ||
                f.threeViewImageUrl ||
                f.itemDesignImageUrl ||
                f.actionPoseImageUrl ||
                f.outfitDesignImageUrl
            );
        });

        if (allConfirmed) {
            await prisma.episode.update({
                where: { id: episodeId },
                data: { status: "REF_READY" },
            });
        }

        return successResponse({
            imageUrl,
            thumbnailUrl,
            message: "Reference image uploaded successfully",
        });
    } catch (error) {
        return handleApiError(error, "upload character form reference image");
    }
}

// DELETE /api/episodes/[id]/characters/[charId]/forms/[formId]/reference-images?imageId=xxx
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string; formId: string }> }
) {
    try {
        const { id: episodeId, charId, formId } = await getRouteParams(params);
        const { searchParams } = new URL(request.url);
        const imageId = searchParams.get("imageId"); // In component it's called imageId but it's the type

        if (!imageId || !typeToFieldMap[imageId]) {
            return badRequestResponse(`Invalid or missing imageId: ${imageId}`);
        }

        // Check episode ownership
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof Response) return authResult;

        const fieldName = typeToFieldMap[imageId];

        // Update the form
        await prisma.characterForm.update({
            where: { id: formId, characterId: charId },
            data: {
                [fieldName]: null
            }
        });

        return successResponse({
            message: "Reference image deleted successfully",
            imageId,
        });
    } catch (error) {
        return handleApiError(error, "delete character form reference image");
    }
}
