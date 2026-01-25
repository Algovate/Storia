import prisma from "@/lib/infra/db";
import { logger } from "@/lib/infra/logger";
import type {
    ReferenceStatus,
    ResourceReferenceStatus,
    MainCharacterReferenceCheck,
    MissingResource,
} from "@/types/reference";

/**
 * Check characters reference status
 */
function checkCharactersReferenceStatus(
    characters: Array<{
        id: string;
        name: string;
        referenceImages: Array<{ id: string }>;
    }>
): ResourceReferenceStatus {
    const status: ResourceReferenceStatus = {
        total: characters.length,
        withConfirmedRef: 0,
        missing: [],
    };

    for (const char of characters) {
        if (char.referenceImages.length > 0) {
            status.withConfirmedRef++;
        } else {
            status.missing.push({
                id: char.id,
                name: char.name,
            });
        }
    }

    return status;
}

/**
 * Check scenes reference status
 */
function checkScenesReferenceStatus(
    scenes: Array<{
        id: string;
        name: string | null;
        order: number;
        referenceImage: { isConfirmed: boolean } | null;
    }>
): ResourceReferenceStatus {
    const status: ResourceReferenceStatus = {
        total: scenes.length,
        withConfirmedRef: 0,
        missing: [],
    };

    for (const scene of scenes) {
        if (scene.referenceImage?.isConfirmed) {
            status.withConfirmedRef++;
        } else {
            status.missing.push({
                id: scene.id,
                name: scene.name || `场景 ${scene.order + 1}`,
            });
        }
    }

    return status;
}

/**
 * Check items reference status
 */
function checkItemsReferenceStatus(
    items: Array<{
        id: string;
        name: string;
        imageUrl: string | null;
        category: string | null;
    }>
): ResourceReferenceStatus {
    const status: ResourceReferenceStatus = {
        total: items.length,
        withConfirmedRef: 0,
        missing: [],
    };

    for (const item of items) {
        if (item.imageUrl) {
            status.withConfirmedRef++;
        } else {
            status.missing.push({
                id: item.id,
                name: item.name,
                category: item.category,
            });
        }
    }

    return status;
}

/**
 * Check reference image status for all resources in an episode
 * 
 * @param episodeId - The episode ID to check
 * @returns Reference status for characters, scenes, and items
 */
export async function checkReferenceStatus(episodeId: string): Promise<ReferenceStatus> {
    try {
        // Fetch episode with all related resources
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                characters: {
                    include: {
                        referenceImages: {
                            where: { isConfirmed: true },
                            select: { id: true },
                        },
                    },
                    orderBy: [{ isMain: "desc" }, { name: "asc" }],
                },
                story: {
                    include: {
                        scenes: {
                            include: {
                                referenceImage: {
                                    select: { isConfirmed: true },
                                },
                            },
                            orderBy: { order: "asc" },
                        },
                    },
                },
                items: {
                    select: {
                        id: true,
                        name: true,
                        imageUrl: true,
                        category: true,
                    },
                    orderBy: { name: "asc" },
                },
            },
        });

        if (!episode) {
            throw new Error(`Episode not found: ${episodeId}`);
        }

        // Check characters
        const charactersStatus = checkCharactersReferenceStatus(episode.characters);

        // Check scenes
        const scenesStatus = checkScenesReferenceStatus(episode.story?.scenes || []);

        // Check items
        const itemsStatus = checkItemsReferenceStatus(episode.items);

        const hasAnyMissing =
            charactersStatus.missing.length > 0 ||
            scenesStatus.missing.length > 0 ||
            itemsStatus.missing.length > 0;

        return {
            characters: charactersStatus,
            scenes: scenesStatus,
            items: itemsStatus,
            hasAnyMissing,
        };
    } catch (error) {
        logger.error(`[ReferenceCheck] Failed to check reference status for episode ${episodeId}:`, error as Error);
        throw error;
    }
}

/**
 * Check if main character has confirmed reference image
 * This is a critical check before generating panels
 */
export async function checkMainCharacterReference(episodeId: string): Promise<MainCharacterReferenceCheck> {
    try {
        const mainCharacter = await prisma.character.findFirst({
            where: {
                episodeId,
                isMain: true,
            },
            include: {
                referenceImages: {
                    where: { isConfirmed: true },
                    select: { id: true },
                },
            },
        });

        if (!mainCharacter) {
            return { hasReference: false };
        }

        return {
            hasReference: mainCharacter.referenceImages.length > 0,
            characterId: mainCharacter.id,
            characterName: mainCharacter.name,
        };
    } catch (error) {
        logger.error(`[ReferenceCheck] Failed to check main character reference for episode ${episodeId}:`, error as Error);
        throw error;
    }
}
