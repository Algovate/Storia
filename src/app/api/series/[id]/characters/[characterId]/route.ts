import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, notFoundResponse, successResponse, noContentResponse, errorResponse } from "@/lib/api/utils";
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

// GET /api/series/[id]/characters/[characterId] - get series character with usage info
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; characterId: string }> }
) {
    const { id, characterId } = await params;
    try {
        const character = await prisma.seriesCharacter.findFirst({
            where: { id: characterId, seriesId: id },
            include: {
                forms: {
                    orderBy: [
                        { order: 'asc' },
                        { createdAt: 'asc' }
                    ]
                },
                defaultForm: true
            }
        });
        if (!character) {
            return notFoundResponse("Series character");
        }

        // Get usage info: which episodes use this character
        const usages = await prisma.character.findMany({
            where: { seriesCharacterId: characterId },
            select: {
                id: true,
                name: true,
                episodeId: true,
                episode: {
                    select: {
                        id: true,
                        name: true,
                        episodeNumber: true,
                    },
                },
            },
        });

        return successResponse({
            ...character,
            usages: usages.map((u) => ({
                characterId: u.id,
                characterName: u.name,
                episodeId: u.episode.id,
                episodeName: u.episode.name,
                episodeNumber: u.episode.episodeNumber,
            })),
            usageCount: usages.length,
        });
    } catch (error) {
        return handleApiError(error, "get series character");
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

        const imageUrlChanged = data.imageUrl !== undefined && data.imageUrl !== character.imageUrl;
        const shouldClearThumbnail = imageUrlChanged && data.thumbnailUrl === undefined;
        const thumbnailUrl = shouldClearThumbnail ? null : data.thumbnailUrl ?? undefined;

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
                storyRole: data.storyRole,
                voiceConfig: toJsonString(data.voiceConfig),
                imageUrl: data.imageUrl ?? undefined,
                thumbnailUrl,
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

        // Block delete if any episode characters still reference this series character
        const linkedCount = await prisma.character.count({
            where: { seriesCharacterId: characterId },
        });
        if (linkedCount > 0) {
            return errorResponse("Series character is referenced by existing episodes", 400);
        }

        await prisma.seriesCharacter.delete({ where: { id: characterId } });
        return noContentResponse();
    } catch (error) {
        return handleApiError(error, "delete series character");
    }
}
