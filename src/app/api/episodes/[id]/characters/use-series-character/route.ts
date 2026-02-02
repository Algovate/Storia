import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, notFoundResponse, errorResponse, getRouteParams } from "@/lib/api/utils";
import { syncCharacterFormsFromSeries } from "@/lib/episode/character-sync";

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

        // 1. Check if already imported by seriesCharacterId
        const alreadyLinked = episode.characters.find(
            (c: any) => c.seriesCharacterId === seriesCharacterId
        ) as any;

        if (alreadyLinked) {
            console.log(`[UseSeriesCharacter] Character already linked: ${alreadyLinked.id}`);
            return successResponse(alreadyLinked);
        }

        // 2. Check for same name but unbound
        const unboundSameName = episode.characters.find(
            (c: any) => c.name === seriesCharacter.name && !c.seriesCharacterId
        ) as any;

        // 3. Check for name conflict (already bound to different series char)
        const conflictingChar = episode.characters.find(
            (c: any) => c.name === seriesCharacter.name && c.seriesCharacterId
        ) as any;

        if (conflictingChar) {
            console.error(`[UseSeriesCharacter] Name conflict: ${seriesCharacter.name}`);
            return errorResponse(
                `角色名称「${seriesCharacter.name}」已被占用（绑定到其他系列角色）`,
                409
            );
        }

        const existingCharacter = unboundSameName;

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
                    lastSyncedAt: new Date(),
                    lastSyncDirection: "from-series",
                },
                include: {
                    defaultForm: true
                } as any,
            });

            // Sync forms using shared helper
            await syncCharacterFormsFromSeries(
                existingCharacter.id,
                seriesCharacter,
                existingCharacter.defaultFormId || undefined
            );

            // Re-fetch to return consistent structure
            character = await prisma.character.findUnique({
                where: { id: existingCharacter.id },
                include: {
                    defaultForm: true,
                    forms: true
                } as any
            });
        } else {
            // Create new episode character from series character
            // Parse images
            const images = (seriesCharacter as any).imagesJson
                ? JSON.parse((seriesCharacter as any).imagesJson)
                : {};
            const imageType = (seriesCharacter as any).imageType || 'faceSheet';
            if (seriesCharacter.imageUrl && !images[imageType]) {
                images[imageType] = seriesCharacter.imageUrl;
            }

            // Parse forms (if available)
            const formsData = (seriesCharacter as any).formsJson
                ? JSON.parse((seriesCharacter as any).formsJson)
                : null;

            // 1. Create character with forms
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
                    storyRole: seriesCharacter.storyRole,
                    voiceConfig: seriesCharacter.voiceConfig,
                    isMain: episode.characters.length === 0,
                    seriesCharacterId: seriesCharacter.id,
                    lastSyncedAt: new Date(),
                    lastSyncDirection: "from-series",
                    forms: {
                        create: formsData ? formsData.map((f: any, index: number) => ({
                            name: f.name,
                            description: f.description,
                            appearance: f.appearance,
                            clothing: f.clothing,
                            colors: f.colors,
                            order: index,
                            faceSheetImageUrl: f.images?.faceSheet || null,
                            threeViewImageUrl: f.images?.threeView || null,
                            actionPoseImageUrl: f.images?.actionPose || null,
                            outfitDesignImageUrl: f.images?.outfitDesign || null,
                            itemDesignImageUrl: f.images?.itemDesign || null,
                        })) : [{
                            name: "默认形态",
                            description: "初始形态",
                            appearance: seriesCharacter.appearance,
                            clothing: seriesCharacter.clothing,
                            colors: seriesCharacter.colors,
                            order: 0,
                            faceSheetImageUrl: images.faceSheet || null,
                            threeViewImageUrl: images.threeView || null,
                            actionPoseImageUrl: images.actionPose || null,
                            outfitDesignImageUrl: images.outfitDesign || null,
                            itemDesignImageUrl: images.itemDesign || null,
                        }]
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
