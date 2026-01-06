import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { handleApiError, notFoundResponse, successResponse, errorResponse } from "@/lib/apiUtils";
import { z } from "zod";

const promoteCharacterSchema = z.object({
    characterId: z.string().min(1, "Character ID is required"),
});

/**
 * POST /api/series/[id]/characters/promote
 * Promote a project character to a series character template
 */
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: seriesId } = await params;
    try {
        const series = await prisma.series.findUnique({ where: { id: seriesId } });
        if (!series) {
            return notFoundResponse("Series");
        }

        const body = await request.json();
        const { characterId } = promoteCharacterSchema.parse(body);

        // Fetch the project character
        const projectCharacter = await prisma.character.findUnique({
            where: { id: characterId },
            include: {
                referenceImage: true,
                episode: { select: { seriesId: true } }
            },
        });

        if (!projectCharacter) {
            return notFoundResponse("Character");
        }

        // Verify the character's project belongs to this series
        if (projectCharacter.episode.seriesId !== seriesId) {
            return errorResponse("Character does not belong to an episode in this series", 400);
        }

        // Check if a series character with this name already exists
        const existing = await prisma.seriesCharacter.findFirst({
            where: { seriesId, name: projectCharacter.name },
        });
        if (existing) {
            return errorResponse(`Series character "${projectCharacter.name}" already exists`, 400);
        }

        // Create the series character from project character
        const seriesCharacter = await prisma.seriesCharacter.create({
            data: {
                seriesId,
                name: projectCharacter.name,
                description: projectCharacter.description,
                appearance: projectCharacter.appearance,
                clothing: projectCharacter.clothing,
                colors: projectCharacter.colors,
                personality: projectCharacter.personality,
                gender: projectCharacter.gender,
                ageRange: projectCharacter.ageRange,
                profession: projectCharacter.profession,
                storyRole: projectCharacter.storyRole,
                background: projectCharacter.background,
                voiceConfig: projectCharacter.voiceConfig,
                imageUrl: projectCharacter.referenceImage?.imageUrl,
                thumbnailUrl: projectCharacter.referenceImage?.thumbnailUrl,
                imageData: projectCharacter.referenceImage?.imageData,
                isConfirmed: projectCharacter.referenceImage?.isConfirmed ?? false,
            },
        });

        // Link the original project character back to the new series character
        await prisma.character.update({
            where: { id: characterId },
            data: { seriesCharacterId: seriesCharacter.id },
        });

        console.log(`[Series] Promoted character "${projectCharacter.name}" to series ${seriesId}`);

        return successResponse({
            seriesCharacter,
            linkedCharacterId: characterId,
        }, 201);
    } catch (error) {
        return handleApiError(error, "promote character to series");
    }
}
