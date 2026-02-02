import prisma from '@/lib/infra/db';
import {
    type ShowCommandOptions,
} from '../utils/output';
import type {
    GenerateRefsCommandOptions,
    ConfirmRefsCommandOptions,
} from '../utils/tasks';
import { generateRefs, confirmRefs } from '../utils/refs';
import type { TaskInfo } from '../utils/refs';
import { runResourceShowCommand } from '../utils/resourceShow';

export type ItemsCommandOptions = ShowCommandOptions;

/**
 * Show items for an episode
 */
export async function runItemsCommand(episodeId: string, options: ItemsCommandOptions = {}) {
    try {
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                items: {
                    orderBy: { name: 'asc' },
                    include: {
                        seriesItem: {
                            select: {
                                name: true
                            }
                        },
                        scenes: {
                            select: {
                                id: true,
                                name: true,
                                order: true
                            }
                        },
                        panels: {
                            select: {
                                id: true,
                                order: true
                            }
                        }
                    }
                }
            }
        });

        if (!episode) {
            console.error(`ERROR: Episode not found (ID: ${episodeId})`);
            process.exit(1);
        }

        const editingBuffer = (episode as any).editingBuffer;
        const extraInfo = editingBuffer ? `Target: ${episode.targetDuration}s | Buffer: ${editingBuffer}x` : `Target: ${episode.targetDuration}s`;

        await runResourceShowCommand({
            episodeId,
            episodeName: episode.name,
            items: episode.items,
            itemType: 'item',
            itemTypePlural: 'items',
            extraInfo,
            options,
            noDataSuggestion: 'Items are extracted during story parsing if mentioned in the story.',
            mapping: (item) => ({
                name: item.name,
                description: item.description || null,
                category: item.category || null,
                hasImage: !!item.imageUrl,
                isConfirmed: item.isConfirmed,
                fromSeries: !!item.seriesItemId,
                seriesItemName: item.seriesItem?.name || null,
                sceneCount: item.scenes.length,
                panelCount: item.panels.length
            }),
            printItem: (item, detailed) => {
                const hasImage = item.imageUrl ? (item.isConfirmed ? '🖼️' : '📷') : '  ';
                const source = item.seriesItemId ? '(Series)' : '(Ep)';
                const category = item.category ? `[${item.category}]` : '';

                console.log(`${hasImage} \x1b[1m${item.name}\x1b[0m ${category} \x1b[2m${source}\x1b[0m | \x1b[33m${item.scenes.length} scenes, ${item.panels.length} panels\x1b[0m`);

                if (detailed) {
                    if (item.description) console.log(`  Desc: ${item.description}`);
                    console.log(`  Usage: ${item.scenes.length} scene(s), ${item.panels.length} panel(s)`);

                    if (item.scenes.length > 0) {
                        const sceneList = item.scenes
                            .sort((a, b) => a.order - b.order)
                            .map(s => `Scene ${s.order + 1}${s.name ? ` (${s.name})` : ''}`)
                            .join(', ');
                        console.log(`  Scenes: ${sceneList}`);
                    }
                    console.log();
                } else {
                    const sceneIndices = item.scenes.sort((a: any, b: any) => a.order - b.order).map((s: any) => `#${s.order + 1}`).join(', ');
                    if (sceneIndices) console.log(`    Usage: ${sceneIndices}`);

                    const desc = item.description?.substring(0, 60) || '';
                    if (desc) console.log(`    \x1b[2m${desc}${desc.length >= 60 ? '...' : ''}\x1b[0m`);
                }
            },
            legend: {
                '🖼️': 'Confirmed Img',
                '📷': 'Unconfirmed Img'
            }
        });

    } catch (error) {
        console.error("ERROR:", error instanceof Error ? error.message : String(error));
        process.exit(1);
    } finally {
        await prisma.$disconnect();
    }
}

/**
 * Generate reference images for items that are missing them
 */
export async function runGenerateRefsCommand(
    episodeId: string,
    options: GenerateRefsCommandOptions = {}
) {
    interface ItemTaskInfo extends TaskInfo {
        itemId: string;
    }

    await generateRefs(
        episodeId,
        options,
        {
            resourceType: 'item',
            resourceTypePlural: 'items',
            fetchEpisode: async (id) => {
                const episode = await prisma.episode.findUnique({
                    where: { id },
                    include: {
                        items: {
                            orderBy: { name: 'asc' }
                        }
                    },
                });
                if (!episode) return null;
                return {
                    id: episode.id,
                    imageGenModel: episode.imageGenModel,
                    aspectRatio: episode.aspectRatio,
                    resources: episode.items,
                };
            },
            filterNeedingRefs: (items) => {
                return items.filter(item => !item.imageUrl || !item.isConfirmed);
            },
            getResourceName: (item) => item.name,
            getResourceDisplay: (item) => {
                const hasUnconfirmed = item.imageUrl ? ' (has unconfirmed)' : '';
                const category = item.category ? ` [${item.category}]` : '';
                return `\x1b[1m${item.name}\x1b[0m${category}${hasUnconfirmed}`;
            },
            createTaskMetadata: (item, episode) => ({
                subType: "ITEM_REF",
                itemId: item.id,
                itemName: item.name,
                description: item.description || "",
                category: item.category || "other",
                imageGenModel: episode.imageGenModel,
            }),
            getTaskInfo: (item, taskId): ItemTaskInfo => ({
                id: item.id,
                name: item.name,
                taskId,
                itemId: item.id,
            }),
            confirmResource: async (taskInfo) => {
                await prisma.episodeItem.update({
                    where: { id: taskInfo.itemId },
                    data: { isConfirmed: true },
                });
            },
            noResourcesMessage: "Items are extracted during story parsing if mentioned in the story.",
        }
    );
}

/**
 * Confirm unconfirmed reference images for items
 */
export async function runConfirmRefsCommand(
    episodeId: string,
    _options: ConfirmRefsCommandOptions = {}
) {
    await confirmRefs(
        episodeId,
        {
            resourceType: 'item',
            resourceTypePlural: 'items',
            fetchEpisode: async (id) => {
                const episode = await prisma.episode.findUnique({
                    where: { id },
                    include: {
                        items: {
                            orderBy: { name: 'asc' }
                        }
                    },
                });
                if (!episode) return null;
                return { resources: episode.items };
            },
            filterNeedingConfirm: (items) => {
                return items.filter(item => item.imageUrl && !item.isConfirmed);
            },
            getResourceName: (item) => item.name,
            getResourceDisplay: (item) => {
                const category = item.category ? ` [${item.category}]` : '';
                return `\x1b[1m${item.name}\x1b[0m${category}`;
            },
            confirmResource: async (item) => {
                await prisma.episodeItem.update({
                    where: { id: item.id },
                    data: { isConfirmed: true },
                });
            },
        }
    );
}
