import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, notFoundResponse, successResponse, errorResponse } from "@/lib/api/utils";
import { syncCharacterFormsFromSeries } from "@/lib/episode/character-sync";

// POST /api/episodes/[id]/characters/[charId]/sync-from-series
// Updates this episode character with the linked series character's data
export async function POST(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string }> }
) {
    const { id: episodeId, charId } = await params;
    try {
        // Get the episode character with its series link
        const character = await prisma.character.findFirst({
            where: { id: charId, episodeId },
            include: {
                seriesCharacter: {
                    include: {
                        defaultForm: true,
                        forms: true  // Include all forms for multi-form characters
                    }
                },
                defaultForm: true,
            } as any,
        }) as any;
        if (!character) {
            return notFoundResponse("Character");
        }
        if (!character.seriesCharacterId || !character.seriesCharacter) {
            return errorResponse("Character is not linked to a series character", 400);
        }

        const sc = character.seriesCharacter;

        // Update the episode character with series character data
        await prisma.character.update({
            where: { id: charId },
            data: {
                name: sc.name,
                description: sc.description,
                appearance: sc.appearance,
                clothing: sc.clothing,
                colors: sc.colors,
                personality: sc.personality,
                gender: sc.gender,
                ageRange: sc.ageRange,
                storyRole: sc.storyRole,
                voiceConfig: sc.voiceConfig,
                // Sync tracking
                lastSyncedAt: new Date(),
                lastSyncDirection: "from-series",
            },
        });

        // Sync forms using the shared helper
        // This handles creating new forms, updating existing ones, and setting default form
        await syncCharacterFormsFromSeries(
            character.id,
            sc,
            character.defaultFormId || undefined
        );

        // Fetch updated character with all forms for UI refresh
        const updated = await prisma.character.findUnique({
            where: { id: charId },
            include: {
                defaultForm: true,
                forms: true,  // Include all forms so UI can display them
            } as any,
        });

        return successResponse({
            message: "Episode character updated from series character",
            character: updated,
            imageSynced: true,
        });
    } catch (error) {
        return handleApiError(error, "sync character from series");
    }
}
