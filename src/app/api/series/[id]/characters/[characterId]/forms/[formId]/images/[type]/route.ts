import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/infra/db";
import { requireSeriesOwnership } from "@/lib/auth/utils";

// Reference image types
type ImageType = 'three_view' | 'face_sheet';

const IMAGE_FIELD_MAP: Record<ImageType, string> = {
    three_view: 'threeViewImageUrl',
    face_sheet: 'faceSheetImageUrl',
};

/**
 * PUT /api/series/[id]/characters/[characterId]/forms/[formId]/images/[type]
 * Upload or update a reference image for a specific type
 */
export async function PUT(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; characterId: string; formId: string; type: string }> }
) {
    try {
        const { id: seriesId, characterId, formId, type } = await params;
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof Response) return authResult;

        // Validate image type
        const fieldName = IMAGE_FIELD_MAP[type as ImageType];
        if (!fieldName) {
            return NextResponse.json(
                { error: `Invalid image type: ${type}. Must be one of: three_view, face_sheet` },
                { status: 400 }
            );
        }

        // Verify form exists and belongs to character/series
        const form = await prisma.seriesCharacterForm.findFirst({
            where: {
                id: formId,
                characterId: characterId,
                character: {
                    seriesId: seriesId,
                },
            },
        });

        if (!form) {
            return NextResponse.json(
                { error: "Form not found" },
                { status: 404 }
            );
        }

        const body = await request.json();
        const { imageUrl } = body;

        if (!imageUrl) {
            return NextResponse.json(
                { error: "Missing imageUrl in request body" },
                { status: 400 }
            );
        }

        // Update the specific image field
        const updatedForm = await prisma.seriesCharacterForm.update({
            where: { id: formId },
            data: {
                [fieldName]: imageUrl,
            },
        });

        return NextResponse.json({
            form: updatedForm,
            imageType: type,
            imageUrl,
        });
    } catch (error) {
        console.error("Error uploading series character form image:", error);
        return NextResponse.json(
            { error: "Failed to upload image" },
            { status: 500 }
        );
    }
}

/**
 * DELETE /api/series/[id]/characters/[characterId]/forms/[formId]/images/[type]
 * Remove a reference image for a specific type
 */
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; characterId: string; formId: string; type: string }> }
) {
    try {
        const { id: seriesId, characterId, formId, type } = await params;
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof Response) return authResult;

        // Validate image type
        const fieldName = IMAGE_FIELD_MAP[type as ImageType];
        if (!fieldName) {
            return NextResponse.json(
                { error: `Invalid image type: ${type}` },
                { status: 400 }
            );
        }

        // Verify form exists
        const form = await prisma.seriesCharacterForm.findFirst({
            where: {
                id: formId,
                characterId: characterId,
                character: {
                    seriesId: seriesId,
                },
            },
        });

        if (!form) {
            return NextResponse.json(
                { error: "Form not found" },
                { status: 404 }
            );
        }

        // Clear the specific image field
        const updatedForm = await prisma.seriesCharacterForm.update({
            where: { id: formId },
            data: {
                [fieldName]: null,
            },
        });

        return NextResponse.json({
            success: true,
            form: updatedForm,
        });
    } catch (error) {
        console.error("Error deleting series character form image:", error);
        return NextResponse.json(
            { error: "Failed to delete image" },
            { status: 500 }
        );
    }
}
