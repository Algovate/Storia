import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse } from "@/lib/api/utils";
import { createSeriesCharacterSchema } from "@/lib/series/validation";
import { requireSeriesOwnership } from "@/lib/auth/utils";
import { toJsonString } from "@/lib/utils/serialization";

// GET /api/series/[id]/characters - list characters under a series
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;
    try {
        const authResult = await requireSeriesOwnership(id);
        if (authResult instanceof NextResponse) return authResult;

        // Check if forms should be included
        const searchParams = request.nextUrl.searchParams;
        const include = searchParams.get('include');
        const includeForms = include?.includes('forms');

        const characters = await prisma.seriesCharacter.findMany({
            where: { seriesId: id },
            include: {
                forms: includeForms ? {
                    orderBy: [
                        { order: 'asc' },
                        { createdAt: 'asc' }
                    ]
                } : false,
                defaultForm: true
            },
            orderBy: { createdAt: 'desc' }
        });

        return successResponse(characters);
    } catch (error) {
        return handleApiError(error, "fetch series characters");
    }
}

// POST /api/series/[id]/characters - create a character template for the series
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    try {
        const authResult = await requireSeriesOwnership(id);
        if (authResult instanceof NextResponse) return authResult;

        const body = await request.json();
        const data = createSeriesCharacterSchema.parse(body);

        const character = await prisma.seriesCharacter.create({
            data: {
                seriesId: id,
                name: data.name,
                description: data.description,
                appearance: data.appearance,
                clothing: data.clothing,
                colors: data.colors,
                personality: data.personality,
                gender: data.gender,
                ageRange: data.ageRange,
                storyRole: data.storyRole,
                voiceConfig: toJsonString(data.voiceConfig),
            },
        });

        return successResponse(character, 201);
    } catch (error) {
        return handleApiError(error, "create series character");
    }
}
