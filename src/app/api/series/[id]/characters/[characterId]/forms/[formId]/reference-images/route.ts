import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { saveImageToFile, generateThumbnail } from "@/lib/image/operations";
import {
    getRouteParams,
    handleApiError,
    successResponse,
    notFoundResponse,
    badRequestResponse,
} from "@/lib/api/utils";
import { requireSeriesOwnership } from "@/lib/auth/utils";

// Mapping from client imageType to SeriesCharacterForm field name
const typeToFieldMap: Record<string, string> = {
    three_view: "threeViewImageUrl",
    sheet: "faceSheetImageUrl",
    item_design: "itemDesignImageUrl",
    action_pose: "actionPoseImageUrl",
    outfit_design: "outfitDesignImageUrl",
};

// POST /api/series/[id]/characters/[characterId]/forms/[formId]/reference-images
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; characterId: string; formId: string }> }
) {
    const { id: seriesId } = await getRouteParams(params);

    // Check ownership
    const authResult = await requireSeriesOwnership(seriesId);
    if (authResult instanceof NextResponse) return authResult;

    try {
        const { characterId, formId } = await getRouteParams(params);

        // Verify character exists and belongs to series
        const character = await prisma.seriesCharacter.findFirst({
            where: { id: characterId, seriesId },
        });

        if (!character) {
            return notFoundResponse("Series Character");
        }

        // Verify form exists and belongs to character
        const form = await prisma.seriesCharacterForm.findFirst({
            where: { id: formId, characterId },
        });

        if (!form) {
            return notFoundResponse("Series Character Form");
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
        const filename = `series_char_${characterId}_form_${formId}_${imageType}_${timestamp}.png`;
        const imageUrl = await saveImageToFile(base64Data, filename, "public/images/characters");

        // Generate thumbnail
        const thumbnailFilename = `series_char_${characterId}_form_${formId}_${imageType}_${timestamp}`;
        // generateThumbnail adds _thumb.png
        const thumbnailUrl = await generateThumbnail(
            base64Data,
            filename,
            "public/images/characters",
            400,
            300
        );

        // Update the form
        await prisma.seriesCharacterForm.update({
            where: { id: formId },
            data: {
                [fieldName]: imageUrl
            }
        });

        // If updating three_view, also update the main character imageUrl for display consistency
        // This ensures the Character card/detail matches the default form's main image
        if (imageType === 'three_view' && form.isDefault) {
            await prisma.seriesCharacter.update({
                where: { id: characterId },
                data: { imageUrl, thumbnailUrl }
            });
        }

        return successResponse({
            imageUrl,
            thumbnailUrl,
            message: "Reference image uploaded successfully",
        });
    } catch (error) {
        return handleApiError(error, "upload series character form reference image");
    }
}

// DELETE /api/series/[id]/characters/[characterId]/forms/[formId]/reference-images?imageId=xxx
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; characterId: string; formId: string }> }
) {
    const { id: seriesId, characterId, formId } = await getRouteParams(params);

    // Check ownership
    const authResult = await requireSeriesOwnership(seriesId);
    if (authResult instanceof NextResponse) return authResult;

    try {
        const { searchParams } = request.nextUrl;
        const imageId = searchParams.get("imageId"); // In component it's called imageId but it's the type

        if (!imageId || !typeToFieldMap[imageId]) {
            return badRequestResponse(`Invalid or missing imageId: ${imageId}`);
        }

        const fieldName = typeToFieldMap[imageId];

        // Update the form
        const form = await prisma.seriesCharacterForm.update({
            where: { id: formId, characterId },
            data: {
                [fieldName]: null
            }
        });

        // We do NOT automatically clear the main character image on delete
        // as it might be used as a standalone thumbnail.
        // The user can update it manually if needed, or upload a new one.

        return successResponse({
            message: "Reference image deleted successfully",
            imageId,
        });
    } catch (error) {
        return handleApiError(error, "delete series character form reference image");
    }
}
