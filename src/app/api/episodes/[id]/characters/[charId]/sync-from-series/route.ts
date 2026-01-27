import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, notFoundResponse, successResponse, errorResponse } from "@/lib/api/utils";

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
                seriesCharacter: true,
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
                profession: sc.profession,
                storyRole: sc.storyRole,
                background: sc.background,
                voiceConfig: sc.voiceConfig,
                // Sync tracking
                lastSyncedAt: new Date(),
                lastSyncDirection: "from-series",
            },
        });

        // Create default form if missing (needed for image sync)
        let formId = character.defaultFormId;
        if (!formId) {
            // Check if any form exists to promote, or create new
            const firstForm = await prisma.characterForm.findFirst({
                where: { characterId: charId },
                orderBy: { order: 'asc' }
            });

            if (firstForm) {
                formId = firstForm.id;
                await prisma.character.update({
                    where: { id: charId },
                    data: { defaultFormId: formId } as any
                });
            } else {
                // Create new default form
                const newForm = await prisma.characterForm.create({
                    data: {
                        characterId: charId,
                        name: "Default",
                        appearance: sc.appearance,
                        clothing: sc.clothing,
                        colors: sc.colors,
                        order: 0
                    }
                });
                formId = newForm.id;
                await prisma.character.update({
                    where: { id: charId },
                    data: { defaultFormId: formId } as any
                });
            }
        }

        // Sync image: update or create referenceImage (prioritize "sheet")
        // Sync image: update CharacterForm directly
        let imageSynced = false;
        if (sc.imageUrl && formId) {
            const updateData: any = {
                faceSheetImageUrl: sc.imageUrl
            };

            await prisma.characterForm.update({
                where: { id: formId },
                data: updateData
            });
            imageSynced = true;
        }

        // Fetch updated character
        const updated = await prisma.character.findUnique({
            where: { id: charId },
            include: {
                defaultForm: true,
            } as any,
        });

        return successResponse({
            message: "Episode character updated from series character",
            character: updated,
            imageSynced,
        });
    } catch (error) {
        return handleApiError(error, "sync character from series");
    }
}
