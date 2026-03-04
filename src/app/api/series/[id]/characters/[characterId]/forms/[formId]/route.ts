import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/infra/db";
import { requireSeriesOwnership } from "@/lib/auth/utils";

/**
 * GET /api/series/[id]/characters/[characterId]/forms/[formId]
 * Get a specific form
 */
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; characterId: string; formId: string }> }
) {
    try {
        const { id: seriesId, characterId, formId } = await params;
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof Response) return authResult;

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

        return NextResponse.json({ form });
    } catch (error) {
        console.error("Error fetching series character form:", error);
        return NextResponse.json(
            { error: "Failed to fetch form" },
            { status: 500 }
        );
    }
}

/**
 * PATCH /api/series/[id]/characters/[characterId]/forms/[formId]
 * Update a form
 */
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; characterId: string; formId: string }> }
) {
    try {
        const { id: seriesId, characterId, formId } = await params;
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof Response) return authResult;
        const body = await request.json();

        // Verify form exists and belongs to character
        const existingForm = await prisma.seriesCharacterForm.findFirst({
            where: {
                id: formId,
                characterId: characterId,
                character: {
                    seriesId: seriesId,
                },
            },
        });

        if (!existingForm) {
            return NextResponse.json(
                { error: "Form not found" },
                { status: 404 }
            );
        }

        const {
            name,
            description,
            appearance,
            clothing,
            colors,
            personality,
            order,
            isDefault,
        } = body;

        // If setting as default, unset other defaults
        if (isDefault && !existingForm.isDefault) {
            await prisma.seriesCharacterForm.updateMany({
                where: {
                    characterId,
                    id: { not: formId },
                },
                data: { isDefault: false },
            });
        }

        const form = await prisma.seriesCharacterForm.update({
            where: { id: formId },
            data: {
                ...(name !== undefined && { name }),
                ...(description !== undefined && { description }),
                ...(appearance !== undefined && { appearance }),
                ...(clothing !== undefined && { clothing }),
                ...(colors !== undefined && { colors }),
                ...(personality !== undefined && { personality }),
                ...(order !== undefined && { order }),
                ...(isDefault !== undefined && { isDefault }),
            },
        });

        // Update character defaultFormId if this form is now default
        if (isDefault) {
            await prisma.seriesCharacter.update({
                where: { id: characterId },
                data: { defaultFormId: formId },
            });
        }

        return NextResponse.json({ form });
    } catch (error) {
        console.error("Error updating series character form:", error);
        return NextResponse.json(
            { error: "Failed to update form" },
            { status: 500 }
        );
    }
}

/**
 * DELETE /api/series/[id]/characters/[characterId]/forms/[formId]
 * Delete a form
 */
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; characterId: string; formId: string }> }
) {
    try {
        const { id: seriesId, characterId, formId } = await params;
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof Response) return authResult;

        // Verify form exists and belongs to character
        const existingForm = await prisma.seriesCharacterForm.findFirst({
            where: {
                id: formId,
                characterId: characterId,
                character: {
                    seriesId: seriesId,
                },
            },
        });

        if (!existingForm) {
            return NextResponse.json(
                { error: "Form not found" },
                { status: 404 }
            );
        }

        // If deleting the default form, clear defaultFormId
        if (existingForm.isDefault) {
            await prisma.seriesCharacter.update({
                where: { id: characterId },
                data: { defaultFormId: null },
            });
        }

        await prisma.seriesCharacterForm.delete({
            where: { id: formId },
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Error deleting series character form:", error);
        return NextResponse.json(
            { error: "Failed to delete form" },
            { status: 500 }
        );
    }
}
