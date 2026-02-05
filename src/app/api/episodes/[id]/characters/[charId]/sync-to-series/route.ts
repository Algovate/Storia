import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, notFoundResponse, successResponse, errorResponse } from "@/lib/api/utils";

// POST /api/episodes/[id]/characters/[charId]/sync-to-series
// Updates the linked series character with this episode character's data
export async function POST(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string }> }
) {
    const { id: episodeId, charId } = await params;
    try {
        // Get the episode character with its series link and default form (which holds reference images)
        const character = await prisma.character.findFirst({
            where: { id: charId, episodeId },
            include: {
                defaultForm: true,
            } as any,
        });
        if (!character) {
            return notFoundResponse("Character");
        }
        if (!character.seriesCharacterId) {
            return errorResponse("Character is not linked to a series character", 400);
        }


        // Update the series character with episode character data
        const updated = await prisma.seriesCharacter.update({
            where: { id: character.seriesCharacterId },
            data: {
                name: character.name,
                description: character.description,
                appearance: character.appearance,
                clothing: character.clothing,
                colors: character.colors,
                personality: character.personality,
                gender: character.gender,
                ageRange: character.ageRange,
                storyRole: character.storyRole,
                voiceConfig: character.voiceConfig,
            },
        });

        // Update sync tracking on the episode character
        await prisma.character.update({
            where: { id: charId },
            data: {
                lastSyncedAt: new Date(),
                lastSyncDirection: "to-series",
            },
        });

        return successResponse({
            message: "Series character updated from episode character",
            seriesCharacter: updated,
        });
    } catch (error) {
        return handleApiError(error, "sync character to series");
    }
}
