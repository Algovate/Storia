import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, notFoundResponse, successResponse, errorResponse } from "@/lib/api/utils";
import { referenceImagesQuery } from "@/lib/infra/queryBuilders";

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
                referenceImages: referenceImagesQuery(),
            },
        });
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

        // Sync image: update or create referenceImage (prioritize "sheet")
        let imageSynced = false;
        if (sc.imageUrl) {
            const existingSheet = character.referenceImages.find(img => img.imageType === "sheet") ||
                character.referenceImages[0];

            if (existingSheet) {
                // Update existing referenceImage
                await prisma.referenceImage.update({
                    where: { id: existingSheet.id },
                    data: {
                        imageUrl: sc.imageUrl,
                        thumbnailUrl: sc.thumbnailUrl,
                        isConfirmed: true, // Auto-confirm if syncing from series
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
                        imageType: "sheet",
                    },
                });
            }
            imageSynced = true;
        }

        // Fetch updated character
        const updated = await prisma.character.findUnique({
            where: { id: charId },
            include: { referenceImages: referenceImagesQuery() },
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
