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
                        defaultForm: true,
                    },
                } as any,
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
            (c: any) => c.name === seriesCharacter.name
        ) as any;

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
                    defaultForm: true
                } as any,
            });

            // Ensure default form exists
            let formId = existingCharacter.defaultForm?.id || existingCharacter.defaultFormId;
            if (!formId) {
                // Create default form if missing
                const newForm = await prisma.characterForm.create({
                    data: {
                        characterId: existingCharacter.id,
                        name: "默认形态",
                        description: "初始形态",
                        appearance: existingCharacter.appearance,
                        clothing: existingCharacter.clothing,
                        colors: existingCharacter.colors,
                        order: 0,
                    }
                });
                formId = newForm.id;
                await prisma.character.update({
                    where: { id: existingCharacter.id },
                    data: { defaultFormId: formId } as any
                });
            }

            // Copy series character's reference image if episode character has none
            // Check defaultForm images
            // Copy series character's reference image if episode character has none
            // Check defaultForm images
            const f = existingCharacter.defaultForm as any;
            const hasImages = f && (f.faceSheetImageUrl || f.threeViewImageUrl);

            if (seriesCharacter.imageUrl && !hasImages && formId) {
                await prisma.characterForm.update({
                    where: { id: formId },
                    data: {
                        faceSheetImageUrl: seriesCharacter.imageUrl
                    } as any
                });
            }
        } else {
            // Create new episode character from series character
            // 1. Create character with default form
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
                    forms: {
                        create: {
                            name: "默认形态",
                            description: "初始形态",
                            appearance: seriesCharacter.appearance,
                            clothing: seriesCharacter.clothing,
                            colors: seriesCharacter.colors,
                            order: 0,
                            // If series char has image, add it to form
                            faceSheetImageUrl: seriesCharacter.imageUrl,
                        }
                    }
                } as any,
                include: {
                    forms: true
                } as any,
            }) as any;

            // 2. Link defaultFormId
            if (character.forms && character.forms.length > 0) {
                await prisma.character.update({
                    where: { id: character.id },
                    data: { defaultFormId: character.forms[0].id } as any
                });
            }

            // Re-fetch to return consistent structure (with defaultForm)
            character = await prisma.character.findUnique({
                where: { id: character.id },
                include: {
                    defaultForm: true
                } as any
            }) as any;
        }

        return successResponse(character, existingCharacter ? 200 : 201);
    } catch (error) {
        return handleApiError(error, "use series character in episode");
    }
}
