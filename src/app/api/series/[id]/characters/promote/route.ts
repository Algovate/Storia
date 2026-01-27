import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, notFoundResponse, successResponse, errorResponse } from "@/lib/api/utils";
import { z } from "zod";

const promoteCharacterSchema = z.object({
    characterId: z.string().min(1, "Character ID is required"),
});

/**
 * POST /api/series/[id]/characters/promote
 * Promote a episode character to a series character template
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

        // Fetch the episode character with default form (to get reference images)
        const episodeCharacter = await prisma.character.findUnique({
            where: { id: characterId },
            include: {
                defaultForm: true,
                episode: { select: { seriesId: true } }
            } as any,
        });

        if (!episodeCharacter) {
            return notFoundResponse("Character");
        }

        const ec = episodeCharacter as any;

        // Verify the character's episode belongs to this series
        if (ec.episode.seriesId !== seriesId) {
            return errorResponse("Character does not belong to an episode in this series", 400);
        }

        // Check if a series character with this name already exists
        const existing = await prisma.seriesCharacter.findFirst({
            where: { seriesId, name: episodeCharacter.name },
        });
        if (existing) {
            return errorResponse(`Series character "${episodeCharacter.name}" already exists`, 400);
        }

        // Get reference images from default form
        const df = episodeCharacter.defaultForm as any;
        const imageUrl = df ? (df.faceSheetImageUrl || df.threeViewImageUrl || df.actionPoseImageUrl || df.outfitDesignImageUrl || df.itemDesignImageUrl) : null;

        // Create the series character from episode character
        const seriesCharacter = await prisma.seriesCharacter.create({
            data: {
                seriesId,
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
                voiceConfig: episodeCharacter.voiceConfig,
                imageUrl: imageUrl,
                thumbnailUrl: null,
                imageData: null,
                isConfirmed: true,
            },
        });

        // Link the original episode character back to the new series character
        await prisma.character.update({
            where: { id: characterId },
            data: { seriesCharacterId: seriesCharacter.id },
        });

        console.log(`[Series] Promoted character "${episodeCharacter.name}" to series ${seriesId}`);

        return successResponse({
            seriesCharacter,
            linkedCharacterId: characterId,
        }, 201);
    } catch (error) {
        return handleApiError(error, "promote character to series");
    }
}
