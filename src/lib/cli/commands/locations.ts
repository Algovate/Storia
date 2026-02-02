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

export type LocationsCommandOptions = ShowCommandOptions;

/**
 * Show locations for an episode
 */
export async function runLocationsCommand(episodeId: string, options: LocationsCommandOptions = {}) {
    try {
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                locations: {
                    orderBy: { name: 'asc' },
                    include: {
                        seriesLocation: {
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
            items: episode.locations,
            itemType: 'location',
            itemTypePlural: 'locations',
            extraInfo,
            options,
            noDataSuggestion: 'Run "storia parse" to extract locations from the story.',
            mapping: (loc) => ({
                name: loc.name,
                description: loc.description || null,
                setting: loc.setting || null,
                mood: loc.mood || null,
                hasImage: !!loc.imageUrl,
                isConfirmed: loc.isConfirmed,
                fromSeries: !!loc.seriesLocationId,
                seriesLocationName: loc.seriesLocation?.name || null,
                sceneCount: loc.scenes.length,
                scenes: loc.scenes.map(s => ({ order: s.order, name: s.name }))
            }),
            printItem: (loc, detailed) => {
                const hasImage = loc.imageUrl ? (loc.isConfirmed ? '🖼️' : '📷') : '  ';
                const source = loc.seriesLocationId ? '(Series)' : '(Ep)';

                console.log(`${hasImage} \x1b[1m${loc.name}\x1b[0m \x1b[2m${source}\x1b[0m | \x1b[33m${loc.scenes.length} scenes\x1b[0m`);

                if (detailed) {
                    if (loc.description) console.log(`  Desc: ${loc.description}`);
                    if (loc.setting) console.log(`  Setting: ${loc.setting}`);
                    if (loc.mood) console.log(`  Mood: ${loc.mood}`);

                    if (loc.scenes.length > 0) {
                        const sceneList = loc.scenes
                            .sort((a, b) => a.order - b.order)
                            .map(s => `Scene ${s.order + 1}${s.name ? ` (${s.name})` : ''}`)
                            .join(', ');
                        console.log(`  Usage: ${sceneList}`);
                    }
                    console.log();
                } else {
                    const desc = loc.description?.substring(0, 60) || loc.setting?.substring(0, 60) || '';
                    if (desc) console.log(`    \x1b[2m${desc}${desc.length >= 60 ? '...' : ''}\x1b[0m`);

                    const sceneIndices = loc.scenes.sort((a: any, b: any) => a.order - b.order).map((s: any) => `#${s.order + 1}`).join(', ');
                    if (sceneIndices) console.log(`    Usage: ${sceneIndices}`);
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
 * Generate reference images for locations that are missing them
 */
export async function runGenerateRefsCommand(
    episodeId: string,
    options: GenerateRefsCommandOptions = {}
) {
    interface LocationTaskInfo extends TaskInfo {
        locationId: string;
    }

    await generateRefs(
        episodeId,
        options,
        {
            resourceType: 'location',
            resourceTypePlural: 'locations',
            fetchEpisode: async (id) => {
                const episode = await prisma.episode.findUnique({
                    where: { id },
                    include: {
                        locations: {
                            orderBy: { name: 'asc' }
                        }
                    },
                });
                if (!episode) return null;
                return {
                    id: episode.id,
                    imageGenModel: episode.imageGenModel,
                    aspectRatio: episode.aspectRatio,
                    resources: episode.locations,
                };
            },
            filterNeedingRefs: (locations) => {
                return locations.filter(loc => !loc.imageUrl || !loc.isConfirmed);
            },
            getResourceName: (loc) => loc.name,
            getResourceDisplay: (loc) => {
                const hasUnconfirmed = loc.imageUrl ? ' (has unconfirmed)' : '';
                return `\x1b[1m${loc.name}\x1b[0m${hasUnconfirmed}`;
            },
            createTaskMetadata: (loc, episode) => ({
                subType: "LOCATION_REF",
                locationId: loc.id,
                locationName: loc.name,
                description: loc.description || "",
                setting: loc.setting || "",
                mood: loc.mood || "",
                imageGenModel: episode.imageGenModel,
                aspectRatio: episode.aspectRatio,
            }),
            getTaskInfo: (loc, taskId): LocationTaskInfo => ({
                id: loc.id,
                name: loc.name,
                taskId,
                locationId: loc.id,
            }),
            confirmResource: async (taskInfo) => {
                await prisma.episodeLocation.update({
                    where: { id: taskInfo.locationId },
                    data: { isConfirmed: true },
                });
            },
            noResourcesMessage: "Run 'storia parse' to extract locations from the story.",
        }
    );
}

/**
 * Confirm unconfirmed reference images for locations
 */
export async function runConfirmRefsCommand(
    episodeId: string,
    _options: ConfirmRefsCommandOptions = {}
) {
    await confirmRefs(
        episodeId,
        {
            resourceType: 'location',
            resourceTypePlural: 'locations',
            fetchEpisode: async (id) => {
                const episode = await prisma.episode.findUnique({
                    where: { id },
                    include: {
                        locations: {
                            orderBy: { name: 'asc' }
                        }
                    },
                });
                if (!episode) return null;
                return { resources: episode.locations };
            },
            filterNeedingConfirm: (locations) => {
                return locations.filter(loc => loc.imageUrl && !loc.isConfirmed);
            },
            getResourceName: (loc) => loc.name,
            getResourceDisplay: (loc) => {
                return `\x1b[1m${loc.name}\x1b[0m`;
            },
            confirmResource: async (loc) => {
                await prisma.episodeLocation.update({
                    where: { id: loc.id },
                    data: { isConfirmed: true },
                });
            },
        }
    );
}
