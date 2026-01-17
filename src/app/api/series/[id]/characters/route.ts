import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, notFoundResponse, successResponse } from "@/lib/api/utils";
import {
    createSeriesCharacterSchema,
} from "@/lib/schemas/seriesSchemas";

function toJsonString(value: unknown) {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value === "string") return value;
    try {
        return JSON.stringify(value);
    } catch {
        return null;
    }
}

// GET /api/series/[id]/characters - list characters under a series
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;
    try {
        const series = await prisma.series.findUnique({
            where: { id },
            include: { characters: true },
        });
        if (!series) {
            return notFoundResponse("Series");
        }
        return successResponse(series.characters);
    } catch (error) {
        return handleApiError(error, "fetch series characters");
    }
}

// POST /api/series/[id]/characters - create a character template for the series
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    try {
        const series = await prisma.series.findUnique({ where: { id } });
        if (!series) {
            return notFoundResponse("Series");
        }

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
                profession: data.profession,
                storyRole: data.storyRole,
                background: data.background,
                voiceConfig: toJsonString(data.voiceConfig),
                imageUrl: data.imageUrl ?? undefined,
                thumbnailUrl: data.thumbnailUrl ?? undefined,
            },
        });

        return successResponse(character, 201);
    } catch (error) {
        return handleApiError(error, "create series character");
    }
}
