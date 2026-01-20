/**
 * Item Creation Module
 * 
 * Handles creation of items during story parsing.
 */

import { Prisma, SeriesItem, EpisodeItem } from "@prisma/client";
import { ParsedItem } from "@/lib/types/story";
import { matchToSeries, findBestMatch } from "../utils/seriesMatcher";
import type { SaveProgress } from "../storyService";
import { logger } from "@/lib/infra/logger";

/**
 * Create items for an episode
 */
export async function createItems(
    tx: Prisma.TransactionClient,
    episodeId: string,
    items: ParsedItem[],
    seriesItemMap: Map<string, SeriesItem>,
    onProgress?: (progress: SaveProgress) => void | Promise<void>
): Promise<EpisodeItem[]> {
    const itemsMatched: Array<{ name: string; seriesName: string; method: string }> = [];
    const itemsCreated: Array<{ name: string; type?: string }> = [];
    
    const itemsToCreate = items.map((item) => {
        const { matched: seriesItem, method: matchMethod } = matchToSeries(
            item.name,
            item.seriesItemRef,
            seriesItemMap,
            findBestMatch
        );

        if (seriesItem) {
            logger.debug(`[StoryService] Bound item "${item.name}" to series item "${seriesItem.name}" via ${matchMethod}`);
            itemsMatched.push({
                name: item.name,
                seriesName: seriesItem.name,
                method: matchMethod
            });
        }

        itemsCreated.push({
            name: item.name,
            type: item.type
        });

        return {
            episodeId,
            name: item.name,
            description: item.description,
            category: item.type,
            seriesItemId: seriesItem?.id,
            imageUrl: seriesItem?.imageUrl,
            thumbnailUrl: seriesItem?.thumbnailUrl,
            imageData: seriesItem?.imageData,
            isConfirmed: !!seriesItem
        };
    });

    if (itemsToCreate.length > 0) {
        await tx.episodeItem.createMany({
            data: itemsToCreate
        });

        // Report progress (internal callback only, no external calls)
        // Note: The caller passes an internal callback that only collects data
        if (onProgress) {
            await onProgress({
                itemsMatched: itemsMatched.length > 0 ? itemsMatched : undefined,
                itemsCreated: itemsCreated.length > 0 ? itemsCreated : undefined
            });
        }

        return tx.episodeItem.findMany({
            where: { episodeId }
        });
    }

    return [];
}
