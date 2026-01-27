import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, notFoundResponse, errorResponse, getRouteParams } from "@/lib/api/utils";
import { z } from "zod";

const pushCharacterSchema = z.object({
    episodeCharacterId: z.string(),
});

// POST /api/series/[id]/characters/push
// Updates a series character with data from an episode character
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: seriesId } = await getRouteParams(params);
        const body = await request.json();
        const { episodeCharacterId } = pushCharacterSchema.parse(body);

        // 1. Fetch Episode Character with default form (for reference images)
        const episodeCharacter = await prisma.character.findUnique({
            where: { id: episodeCharacterId },
            include: {
                defaultForm: true,
            } as any,
        });

        if (!episodeCharacter) {
            return notFoundResponse("Episode character");
        }

        if (!episodeCharacter.seriesCharacterId) {
            return errorResponse("Character is not linked to a series character", 400);
        }

        // 2. Fetch Series Character to ensure it exists and belongs to this series
        const seriesCharacter = await prisma.seriesCharacter.findUnique({
            where: { id: episodeCharacter.seriesCharacterId },
        });

        if (!seriesCharacter) {
            return notFoundResponse("Series character");
        }

        if (seriesCharacter.seriesId !== seriesId) {
            return errorResponse("Series character does not belong to this series", 400);
        }

        // 3. Prepare Update Data
        // We overwrite series character fields with episode character fields
        // Only if they are not null/undefined/empty (optional: or strictly overwrite everything?)
        // The plan said "OVERWRITE the fields". So we overwrite.

        const updateData: any = {
            name: episodeCharacter.name,
            description: episodeCharacter.description,
            appearance: episodeCharacter.appearance,
            clothing: episodeCharacter.clothing,
            colors: episodeCharacter.colors,
            personality: episodeCharacter.personality,
            gender: episodeCharacter.gender,
            ageRange: episodeCharacter.ageRange,
            profession: episodeCharacter.profession,
            storyRole: episodeCharacter.storyRole,
            background: episodeCharacter.background,
            voiceConfig: episodeCharacter.voiceConfig ?? undefined,
        };

        // 4. Handle Image
        // If episode character has a confirmed image, we update the series character image
        const df = episodeCharacter.defaultForm as any;
        const imageUrl = df ? (df.faceSheetImageUrl || df.threeViewImageUrl || df.actionPoseImageUrl || df.outfitDesignImageUrl || df.itemDesignImageUrl) : null;

        if (imageUrl) {
            updateData.imageUrl = imageUrl;
            // updateData.thumbnailUrl = confirmedImage.thumbnailUrl; // No longer available directly on form
            // updateData.imageData = confirmedImage.imageData; // No longer available
            updateData.isConfirmed = true;
        }

        // 5. Perform Update
        const updatedSeriesCharacter = await prisma.seriesCharacter.update({
            where: { id: seriesCharacter.id },
            data: updateData,
        });

        return successResponse({ seriesCharacter: updatedSeriesCharacter });

    } catch (error) {
        return handleApiError(error, "push episode character to series");
    }
}
