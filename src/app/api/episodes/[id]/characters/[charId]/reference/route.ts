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

// Helper type for character with reference image
type CharacterEntry = Character & {
    referenceImages?: ReferenceImage[];
};

// POST /api/episodes/[id]/characters/[charId]/reference - Generate reference image (async)
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string }> }
) {
    try {
        const { id: episodeId, charId } = await getRouteParams(params);

        const character = await prisma.character.findFirst({
            where: { id: charId, episodeId },
            include: { referenceImages: true },
        });

        if (!character) {
            return notFoundResponse("Character");
        }

        // Fetch episode to get imageGenModel setting
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
        });

        // Find style reference from confirmed characters
        // Strategy: Use the confirmed image of the MAIN character (if this is not main), or any confirmed char.
        // Prefer "sheet" type if available, otherwise any.
        let styleReferenceImageUrl: string | undefined;
        let styleRefCharId: string | undefined;

        const allCharacters = await prisma.character.findMany({
            where: { episodeId },
            include: { referenceImages: true },
        });

        const getConfirmedImage = (c: any) => c.referenceImages.find((img: any) => img.isConfirmed);

        // 1. Try to find Main Character with confirmed image (if current is not main)
        if (!character.isMain) {
            const mainChar = allCharacters.find(c => c.isMain && c.id !== charId);
            if (mainChar) {
                const img = getConfirmedImage(mainChar);
                if (img) {
                    styleReferenceImageUrl = img.imageUrl;
                    styleRefCharId = mainChar.id;
                }
            }
        }

        // 2. If no main char ref found, use ANY other confirmed character
        if (!styleReferenceImageUrl) {
            const otherChar = allCharacters.find(c => c.id !== charId && getConfirmedImage(c));
            if (otherChar) {
                const img = getConfirmedImage(otherChar);
                if (img) {
                    styleReferenceImageUrl = img.imageUrl;
                    styleRefCharId = otherChar.id;
                }
            }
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
                    styleReferenceImageUrl, // This is key for consistency
                    styleRefCharId,
                    isMain: character.isMain,
                    hasExistingRef: character.referenceImages.length > 0,
                    imageGenModel: (episode as { imageGenModel?: string } | null)?.imageGenModel,
                    // Default to generating a SHEET for now as per user request
                    imageType: "sheet"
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

        // We need the image ID to confirm specific image, but for now we might be confirming the 'main' one?
        // Wait, the UI might send just isConfirmed for "the" reference.
        // With multiple images, we need to know WHICH image to confirm.
        // For backward compatibility, if body has no imageId, we might need to find the latest?
        // BUT, the request body usually just had isConfirmed.
        // Let's check the schema again. It was confirmReferenceSchema = z.object({ isConfirmed: z.boolean() });

        // We really should require imageId. But for now let's assume we confirm ALL or the SHEET?
        // Actually, let's fetch the character and see.

        const character = await prisma.character.findFirst({
            where: { id: charId, episodeId },
            include: { referenceImages: true },
        });

        if (!character) {
            return notFoundResponse("Character");
        }

        if (!character.referenceImages || character.referenceImages.length === 0) {
            return notFoundResponse("Reference image");
        }

        // AUTO-MIGRATION LOGIC:
        // If we are confirming, we probably want to confirm the most recently created one if imageId is missing?
        // Refactoring to support imageId in body would be best, but let's stick to simple "confirm last" if ambiguous for now,
        // OR confirm all?
        // Let's try to confirm the latest one.
        const targetImage = character.referenceImages.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];

        const updatedImage = await prisma.referenceImage.update({
            where: { id: targetImage.id },
            data: { isConfirmed },
        });

        if (isConfirmed) {
            const allCharacters = await prisma.character.findMany({
                where: { episodeId },
                include: { referenceImages: true },
            });

            // Check if ALL characters have AT LEAST ONE confirmed image
            const allConfirmed = allCharacters.every(c =>
                c.referenceImages.some(img => img.isConfirmed)
            );

            if (allConfirmed) {
                await prisma.episode.update({
                    where: { id: episodeId },
                    data: { status: "REF_READY" },
                });
            }
        }

        return successResponse({
            referenceImage: {
                id: updatedImage.id,
                imageUrl: updatedImage.imageUrl,
                thumbnailUrl: updatedImage.thumbnailUrl,
                isConfirmed: updatedImage.isConfirmed,
                imageType: updatedImage.imageType,
            },
            message: isConfirmed ? "Reference image confirmed" : "Confirmation removed",
        });
    } catch (error) {
        return handleApiError(error, "update reference image");
    }
}
