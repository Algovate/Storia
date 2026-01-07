import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { loadPublicImageAsBase64 } from "@/lib/image/operations";
import { z } from "zod";
import type { Character, ReferenceImage } from "@prisma/client";
import { AsyncTaskType } from "@prisma/client";
import {
    getRouteParams,
    handleApiError,
    successResponse,
    notFoundResponse,
} from "@/lib/apiUtils";

const confirmReferenceSchema = z.object({
    isConfirmed: z.boolean(),
});

type CharacterWithRef = Character & { referenceImage: ReferenceImage | null };

// POST /api/episodes/[id]/characters/[charId]/reference - Generate reference image (async)
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string }> }
) {
    try {
        const { id: episodeId, charId } = await getRouteParams(params);

        const character = await prisma.character.findFirst({
            where: { id: charId, episodeId },
            include: { referenceImage: true },
        });

        if (!character) {
            return notFoundResponse("Character");
        }

        // Fetch episode to get imageGenModel setting
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
        });

        // Find style reference from confirmed characters
        let styleReferenceImageUrl: string | undefined;
        const allCharacters = await prisma.character.findMany({
            where: { episodeId },
            include: { referenceImage: true },
        });

        const styleRefChar = allCharacters.find(
            (c: CharacterWithRef) => c.isMain && c.id !== charId && c.referenceImage?.isConfirmed
        ) || allCharacters.find(
            (c: CharacterWithRef) => c.id !== charId && c.referenceImage?.isConfirmed
        );

        if (styleRefChar?.referenceImage?.imageUrl) {
            styleReferenceImageUrl = styleRefChar.referenceImage.imageUrl;
        }

        // Create async task for character reference generation
        const task = await prisma.asyncTask.create({
            data: {
                episodeId,
                type: AsyncTaskType.IMAGE_GENERATION,
                status: "PENDING",
                metadata: JSON.stringify({
                    subType: "CHARACTER_REF",
                    characterId: charId,
                    characterName: character.name,
                    appearance: character.appearance,
                    clothing: character.clothing,
                    colors: character.colors,
                    styleReferenceImageUrl,
                    isMain: character.isMain,
                    hasExistingRef: !!character.referenceImage,
                    existingRefId: character.referenceImage?.id,
                    imageGenModel: (episode as { imageGenModel?: string } | null)?.imageGenModel,
                }),
            },
        });

        return successResponse({
            taskId: task.id,
            message: "Character reference generation started",
        }, 202);
    } catch (error) {
        return handleApiError(error, "generate reference image");
    }
}

// PATCH /api/episodes/[id]/characters/[charId]/reference - Confirm reference image
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string }> }
) {
    try {
        const { id: episodeId, charId } = await getRouteParams(params);
        const body = await request.json();
        const { isConfirmed } = confirmReferenceSchema.parse(body);

        const character = await prisma.character.findFirst({
            where: { id: charId, episodeId },
            include: { referenceImage: true },
        });

        if (!character) {
            return notFoundResponse("Character");
        }

        if (!character.referenceImage) {
            return notFoundResponse("Reference image");
        }

        const referenceImage = await prisma.referenceImage.update({
            where: { id: character.referenceImage.id },
            data: { isConfirmed },
        });

        if (isConfirmed) {
            const allCharacters = await prisma.character.findMany({
                where: { episodeId },
                include: { referenceImage: true },
            });

            if (allCharacters.every((c: CharacterWithRef) => c.referenceImage?.isConfirmed)) {
                await prisma.episode.update({
                    where: { id: episodeId },
                    data: { status: "REF_READY" },
                });
            }
        }

        return successResponse({
            referenceImage: {
                id: referenceImage.id,
                imageUrl: referenceImage.imageUrl,
                thumbnailUrl: referenceImage.thumbnailUrl,
                isConfirmed: referenceImage.isConfirmed,
            },
            message: isConfirmed ? "Reference image confirmed" : "Confirmation removed",
        });
    } catch (error) {
        return handleApiError(error, "update reference image");
    }
}
