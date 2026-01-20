/**
 * Resource Cleanup Utilities
 * 
 * Handles cleanup of partially created resources in case of failure.
 */

import prisma from "@/lib/infra/db";
import { logger } from "@/lib/infra/logger";

/**
 * Resources created during story parsing, tracked for cleanup on failure
 */
export interface CreatedResources {
    storyId?: string;
    characterIds: string[];
    itemIds: string[];
    sceneIds: string[];
}

/**
 * Clean up partially created resources in case of failure
 * This is a helper method that can be called if saveParsedStory fails partway through
 */
export async function cleanupCreatedResources(
    episodeId: string,
    resources: CreatedResources
): Promise<void> {
    try {
        // Delete in reverse order of creation to respect foreign key constraints
        if (resources.sceneIds.length > 0) {
            await prisma.scene.deleteMany({
                where: { id: { in: resources.sceneIds } }
            });
        }
        if (resources.itemIds.length > 0) {
            await prisma.episodeItem.deleteMany({
                where: { id: { in: resources.itemIds } }
            });
        }
        if (resources.characterIds.length > 0) {
            await prisma.character.deleteMany({
                where: { id: { in: resources.characterIds } }
            });
        }
        if (resources.storyId) {
            await prisma.story.delete({
                where: { id: resources.storyId }
            });
        }
        logger.debug(`[StoryService] Cleaned up ${resources.sceneIds.length} scenes, ${resources.itemIds.length} items, ${resources.characterIds.length} characters, and story ${resources.storyId || 'none'}`);
    } catch (cleanupError) {
        // Log but don't throw - cleanup failure shouldn't mask the original error
        logger.error(`[StoryService] Failed to cleanup resources:`, cleanupError as Error);
    }
}
