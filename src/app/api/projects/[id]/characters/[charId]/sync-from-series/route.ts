import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { handleApiError, notFoundResponse, successResponse, errorResponse } from "@/lib/apiUtils";

// POST /api/projects/[id]/characters/[charId]/sync-from-series
// Updates this project character with the linked series character's data
export async function POST(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string }> }
) {
    const { id: projectId, charId } = await params;
    try {
        // Get the project character with its series link
        const character = await prisma.character.findFirst({
            where: { id: charId, projectId },
            include: {
                seriesCharacter: true,
                referenceImage: true,
            },
        });
        if (!character) {
            return notFoundResponse("Character");
        }
        if (!character.seriesCharacterId || !character.seriesCharacter) {
            return errorResponse("Character is not linked to a series character", 400);
        }

        const sc = character.seriesCharacter;

        // Update the project character with series character data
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

        // Sync image: update or create referenceImage
        let imageSynced = false;
        if (sc.imageUrl) {
            if (character.referenceImage) {
                // Update existing referenceImage
                await prisma.referenceImage.update({
                    where: { id: character.referenceImage.id },
                    data: {
                        imageUrl: sc.imageUrl,
                        thumbnailUrl: sc.thumbnailUrl,
                    },
                });
            } else {
                // Create new referenceImage
                await prisma.referenceImage.create({
                    data: {
                        characterId: charId,
                        imageUrl: sc.imageUrl,
                        thumbnailUrl: sc.thumbnailUrl,
                        isConfirmed: true,
                    },
                });
            }
            imageSynced = true;
        }

        // Fetch updated character
        const updated = await prisma.character.findUnique({
            where: { id: charId },
            include: { referenceImage: true },
        });

        return successResponse({
            message: "Project character updated from series character",
            character: updated,
            imageSynced,
        });
    } catch (error) {
        return handleApiError(error, "sync character from series");
    }
}
