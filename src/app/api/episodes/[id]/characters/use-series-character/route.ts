import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, notFoundResponse, errorResponse, getRouteParams } from "@/lib/api/utils";

// POST /api/episodes/[id]/characters/use-series-character
// Creates or links an episode character from a series character
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: episodeId } = await getRouteParams(params);
        const body = await request.json();
        const { seriesCharacterId } = body;

        if (!seriesCharacterId || typeof seriesCharacterId !== "string") {
            return errorResponse("seriesCharacterId is required", 400);
        }

        // Get the episode
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                characters: {
                    include: {
                        referenceImages: true,
                    },
                },
            },
        });

        if (!episode) {
            console.error(`[UseSeriesCharacter] Episode not found: ${episodeId}`);
            return notFoundResponse("Episode");
        }

        // Require episode to be part of a series to use series characters
        if (!episode.seriesId) {
            console.error(`[UseSeriesCharacter] Episode ${episodeId} has no seriesId`);
            return errorResponse(
                "Episode must be part of a series to use series characters",
                400
            );
        }

        // Get the series character
        const seriesCharacter = await prisma.seriesCharacter.findUnique({
            where: { id: seriesCharacterId },
        });

        if (!seriesCharacter) {
            console.error(`[UseSeriesCharacter] Series character not found: ${seriesCharacterId}`);
            return notFoundResponse("Series character");
        }

        // Validate that the series character belongs to the same series as the episode
        if (seriesCharacter.seriesId !== episode.seriesId) {
            console.error(
                `[UseSeriesCharacter] Mismatch: Series char ${seriesCharacterId} (series ${seriesCharacter.seriesId}) vs Episode ${episodeId} (series ${episode.seriesId})`
            );
            return errorResponse(
                "Series character does not belong to the same series as the episode",
                400
            );
        }

        // Check if an episode character with the same name already exists
        const existingCharacter = episode.characters.find(
            (c) => c.name === seriesCharacter.name
        ) as typeof episode.characters[0] | undefined;

        let character;

        if (existingCharacter) {
            // Link existing character to series character
            if (existingCharacter.seriesCharacterId) {
                return successResponse(existingCharacter);
            }

            // Update existing character to link it
            character = await prisma.character.update({
                where: { id: existingCharacter.id },
                data: {
                    seriesCharacterId: seriesCharacter.id,
                    voiceConfig: existingCharacter.voiceConfig ?? seriesCharacter.voiceConfig ?? undefined,
                    background: existingCharacter.background ?? seriesCharacter.background ?? undefined,
                },
                include: {
                    referenceImages: true,
                },
            });

            // Copy series character's reference image if episode character has none
            if (seriesCharacter.imageUrl && existingCharacter.referenceImages.length === 0) {
                await prisma.referenceImage.create({
                    data: {
                        characterId: existingCharacter.id,
                        imageUrl: seriesCharacter.imageUrl,
                        thumbnailUrl: seriesCharacter.thumbnailUrl || undefined,
                        imageData: seriesCharacter.imageData || undefined,
                        isConfirmed: seriesCharacter.isConfirmed,
                        imageType: "sheet",
                    },
                });
            }
        } else {
            // Create new episode character from series character
            character = await prisma.character.create({
                data: {
                    episodeId,
                    name: seriesCharacter.name,
                    description: seriesCharacter.description,
                    appearance: seriesCharacter.appearance,
                    clothing: seriesCharacter.clothing,
                    colors: seriesCharacter.colors,
                    personality: seriesCharacter.personality,
                    gender: seriesCharacter.gender,
                    ageRange: seriesCharacter.ageRange,
                    profession: seriesCharacter.profession,
                    storyRole: seriesCharacter.storyRole,
                    background: seriesCharacter.background,
                    voiceConfig: seriesCharacter.voiceConfig,
                    isMain: episode.characters.length === 0, // First character is main
                    seriesCharacterId: seriesCharacter.id,
                    referenceImages: seriesCharacter.imageUrl
                        ? {
                            create: {
                                imageUrl: seriesCharacter.imageUrl,
                                thumbnailUrl: seriesCharacter.thumbnailUrl || undefined,
                                imageData: seriesCharacter.imageData || undefined,
                                isConfirmed: seriesCharacter.isConfirmed,
                                imageType: "sheet",
                            },
                        }
                        : undefined,
                },
                include: {
                    referenceImages: true,
                },
            });
        }

        return successResponse(character, existingCharacter ? 200 : 201);
    } catch (error) {
        return handleApiError(error, "use series character in episode");
    }
}
