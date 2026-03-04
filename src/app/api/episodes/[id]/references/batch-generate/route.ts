import type { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { z } from "zod";
import { AsyncTaskType } from "@prisma/client";
import {
    getRouteParams,
    handleApiError,
    successResponse,
    badRequestResponse,
} from "@/lib/api/utils";
import { requireEpisodeOwnership } from "@/lib/auth/utils";
import { getSceneLocationSetting } from "@/lib/scene/utils";

const batchGenerateSchema = z.object({
    characters: z.array(z.string()).optional(),
    scenes: z.array(z.string()).optional(),
    items: z.array(z.string()).optional(),
});

/**
 * Get style reference images for character generation
 */
async function getStyleReferenceImages(
    episodeId: string,
    seriesStyleReferenceImages: string | null | undefined
): Promise<{ styleReferenceImageUrls?: string[]; styleRefCharId?: string }> {
    let styleReferenceImageUrls: string[] | undefined;
    let styleRefCharId: string | undefined;

    // Try series-level style reference images first
    if (seriesStyleReferenceImages) {
        try {
            const seriesRefImages = JSON.parse(
                seriesStyleReferenceImages
            ) as Array<{ imageUrl: string; thumbnailUrl?: string | null }>;
            if (seriesRefImages && seriesRefImages.length > 0) {
                styleReferenceImageUrls = seriesRefImages.map((img) => img.imageUrl);
            }
        } catch (e) {
            console.warn("Failed to parse series styleReferenceImages:", e);
        }
    }

    // If no series reference images, try to find main character with confirmed image
    if (!styleReferenceImageUrls || styleReferenceImageUrls.length === 0) {
        const allCharacters = await prisma.character.findMany({
            where: { episodeId },
            include: {
                defaultForm: true
            } as any,
        });

        const mainChar = allCharacters.find((c) => c.isMain);
        if (mainChar) {
            const df = mainChar.defaultForm as any;
            const imageUrl = df ? (df.faceSheetImageUrl || df.threeViewImageUrl) : null;
            if (imageUrl) {
                styleReferenceImageUrls = [imageUrl];
                styleRefCharId = mainChar.id;
            }
        }
    }

    return { styleReferenceImageUrls, styleRefCharId };
}

/**
 * Create character reference generation tasks
 */
async function createCharacterReferenceTasks(
    episodeId: string,
    characterIds: string[],
    episode: {
        series?: {
            styleReferenceImages?: string | null;
            imageGenModel?: string | null;
        } | null;
    }
): Promise<string[]> {
    const characters = await prisma.character.findMany({
        where: {
            id: { in: characterIds },
            episodeId,
        },
        include: {
            defaultForm: true
        } as any,
    });

    const { styleReferenceImageUrls, styleRefCharId } = await getStyleReferenceImages(
        episodeId,
        episode.series?.styleReferenceImages
    );

    const taskIds: string[] = [];
    for (const char of characters) {
        const task = await prisma.asyncTask.create({
            data: {
                episodeId,
                type: AsyncTaskType.IMAGE_GENERATION,
                status: "PENDING",
                metadata: JSON.stringify({
                    subType: "CHARACTER_REF",
                    characterId: char.id,
                    characterName: char.name,
                    appearance: char.appearance,
                    clothing: char.clothing,
                    colors: char.colors,
                    styleReferenceImageUrls,
                    styleRefCharId,
                    isMain: char.isMain,
                    hasExistingRef: (() => {
                        const f = char.defaultForm as any;
                        return !!(f && (f.faceSheetImageUrl || f.threeViewImageUrl));
                    })(),
                    imageGenModel: episode.series?.imageGenModel || undefined,
                    imageType: "sheet",
                }),
            },
        });
        taskIds.push(task.id);
    }

    return taskIds;
}

/**
 * Create scene reference generation tasks
 */
async function createSceneReferenceTasks(
    episodeId: string,
    sceneIds: string[],
    episode: {
        imageGenModel?: string | null;
        aspectRatio?: string | null;
    }
): Promise<string[]> {
    const scenes = await prisma.scene.findMany({
        where: {
            id: { in: sceneIds },
            story: {
                episodeId,
            },
        },
        include: {
            referenceImage: true,
            episodeLocation: true,
        },
    });

    const taskIds: string[] = [];
    for (const scene of scenes) {
        const task = await prisma.asyncTask.create({
            data: {
                episodeId,
                type: AsyncTaskType.IMAGE_GENERATION,
                status: "PENDING",
                metadata: JSON.stringify({
                    sceneId: scene.id,
                    description: scene.description,
                    setting: getSceneLocationSetting(scene),
                    mood: scene.mood,
                    imageGenModel: episode.imageGenModel,
                    aspectRatio: episode.aspectRatio,
                }),
            },
        });
        taskIds.push(task.id);
    }

    return taskIds;
}

/**
 * Create item reference generation tasks
 */
async function createItemReferenceTasks(
    episodeId: string,
    itemIds: string[],
    episode: {
        imageGenModel?: string | null;
    }
): Promise<string[]> {
    const items = await prisma.episodeItem.findMany({
        where: {
            id: { in: itemIds },
            episodeId,
        },
    });

    const taskIds: string[] = [];
    for (const item of items) {
        const task = await prisma.asyncTask.create({
            data: {
                episodeId,
                type: AsyncTaskType.IMAGE_GENERATION,
                status: "PENDING",
                metadata: JSON.stringify({
                    subType: "ITEM_REF",
                    itemId: item.id,
                    itemName: item.name,
                    description: item.description || "",
                    category: item.category || "other",
                    imageGenModel: episode.imageGenModel,
                }),
            },
        });
        taskIds.push(task.id);
    }

    return taskIds;
}

// POST /api/episodes/[id]/references/batch-generate - Batch generate reference images
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getRouteParams(params).then((p) => p.id);
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof Response) return authResult;
        const body = await request.json();
        const requestData = batchGenerateSchema.parse(body);

        // Validate that at least one resource type is provided
        if (
            (!requestData.characters || requestData.characters.length === 0) &&
            (!requestData.scenes || requestData.scenes.length === 0) &&
            (!requestData.items || requestData.items.length === 0)
        ) {
            return badRequestResponse("At least one resource type must be provided");
        }

        const taskIds: string[] = [];

        // Fetch episode with series for style context
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                series: {
                    select: {
                        styleReferenceImages: true,
                        imageGenModel: true,
                        colorPalette: true,
                        lightingStyle: true,
                        textureStyle: true,
                        globalNegativePrompt: true,
                        styleLocks: true,
                        stylePreset: true,
                        styleDetail: true,
                        cinematicStyle: true,
                        toneGuideline: true,
                    },
                },
            },
        });

        if (!episode) {
            return badRequestResponse("Episode not found");
        }

        // Generate character references
        if (requestData.characters && requestData.characters.length > 0) {
            const characterTaskIds = await createCharacterReferenceTasks(
                episodeId,
                requestData.characters,
                episode
            );
            taskIds.push(...characterTaskIds);
        }

        // Generate scene references
        if (requestData.scenes && requestData.scenes.length > 0) {
            const sceneTaskIds = await createSceneReferenceTasks(
                episodeId,
                requestData.scenes,
                episode
            );
            taskIds.push(...sceneTaskIds);
        }

        // Generate item references
        if (requestData.items && requestData.items.length > 0) {
            const itemTaskIds = await createItemReferenceTasks(
                episodeId,
                requestData.items,
                episode
            );
            taskIds.push(...itemTaskIds);
        }

        return successResponse({
            taskIds,
            message: `Created ${taskIds.length} generation task(s)`,
        });
    } catch (error) {
        return handleApiError(error, "batch generate reference images");
    }
}
