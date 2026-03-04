import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/infra/db";
import { requireSeriesOwnership } from "@/lib/auth/utils";

/**
 * GET /api/series/[id]/characters/[characterId]/forms
 * Get all forms for a series character
 */
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; characterId: string }> }
) {
    try {
        const { id: seriesId, characterId } = await params;
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof Response) return authResult;

        // Verify character belongs to series
        const character = await prisma.seriesCharacter.findFirst({
            where: {
                id: characterId,
                seriesId: seriesId,
            },
        });

        if (!character) {
            return NextResponse.json(
                { error: "Character not found" },
                { status: 404 }
            );
        }

        const forms = await prisma.seriesCharacterForm.findMany({
            where: { characterId },
            orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
        });

        return NextResponse.json({ forms });
    } catch (error) {
        console.error("Error fetching series character forms:", error);
        return NextResponse.json(
            { error: "Failed to fetch forms" },
            { status: 500 }
        );
    }
}

/**
 * POST /api/series/[id]/characters/[characterId]/forms
 * Create a new form for a series character
 */
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; characterId: string }> }
) {
    try {
        const { id: seriesId, characterId } = await params;
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof Response) return authResult;
        const body = await request.json();

        // Verify character belongs to series
        const character = await prisma.seriesCharacter.findFirst({
            where: {
                id: characterId,
                seriesId: seriesId,
            },
        });

        if (!character) {
            return NextResponse.json(
                { error: "Character not found" },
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
            order = 0,
            isDefault = false,
        } = body;

        // Validate required fields
        if (!name || !appearance || !clothing || !colors) {
            return NextResponse.json(
                { error: "Missing required fields: name, appearance, clothing, colors" },
                { status: 400 }
            );
        }

        const existingCount = await prisma.seriesCharacterForm.count({
            where: { characterId },
        });
        const shouldSetDefault = isDefault || existingCount === 0;

        // If this form should be default, unset other defaults first
        if (shouldSetDefault) {
            await prisma.seriesCharacterForm.updateMany({
                where: { characterId },
                data: { isDefault: false },
            });
        }

        const form = await prisma.seriesCharacterForm.create({
            data: {
                characterId,
                name,
                description,
                appearance,
                clothing,
                colors,
                personality: personality ?? null,
                order,
                isDefault: shouldSetDefault,
            },
        });

        // If this is the first form or set as default, update character defaultFormId
        if (shouldSetDefault) {
            await prisma.seriesCharacter.update({
                where: { id: characterId },
                data: { defaultFormId: form.id },
            });
        }

        return NextResponse.json({ form }, { status: 201 });
    } catch (error) {
        console.error("Error creating series character form:", error);
        return NextResponse.json(
            { error: "Failed to create form" },
            { status: 500 }
        );
    }
}
