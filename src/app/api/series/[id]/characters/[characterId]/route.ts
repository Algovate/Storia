import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { handleApiError, notFoundResponse, successResponse, noContentResponse, errorResponse } from "@/lib/apiUtils";
import { updateSeriesCharacterSchema } from "@/lib/schemas/seriesSchemas";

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

// PATCH /api/series/[id]/characters/[characterId] - update a series character
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; characterId: string }> }
) {
    const { id, characterId } = await params;
    try {
        const body = await request.json();
        const data = updateSeriesCharacterSchema.parse(body);

        const character = await prisma.seriesCharacter.findFirst({
            where: { id: characterId, seriesId: id },
        });
        if (!character) {
            return notFoundResponse("Series character");
        }

        const updated = await prisma.seriesCharacter.update({
            where: { id: characterId },
            data: {
                name: data.name ?? undefined,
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

        return successResponse(updated);
    } catch (error) {
        return handleApiError(error, "update series character");
    }
}

// DELETE /api/series/[id]/characters/[characterId] - delete a series character
export async function DELETE(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; characterId: string }> }
) {
    const { id, characterId } = await params;
    try {
        const character = await prisma.seriesCharacter.findFirst({
            where: { id: characterId, seriesId: id },
        });
        if (!character) {
            return notFoundResponse("Series character");
        }

        // Block delete if any project characters still reference this series character
        const linkedCount = await prisma.character.count({
            where: { seriesCharacterId: characterId },
        });
        if (linkedCount > 0) {
            return errorResponse("Series character is referenced by existing projects", 400);
        }

        await prisma.seriesCharacter.delete({ where: { id: characterId } });
        return noContentResponse();
    } catch (error) {
        return handleApiError(error, "delete series character");
    }
}
