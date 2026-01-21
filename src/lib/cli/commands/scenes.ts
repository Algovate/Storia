import prisma from '@/lib/infra/db';
import {
    type ShowCommandOptions,
    printHeader,
    printEpisodeInfo,
    printSection,
    printLegend,
    printDetailedHint,
    handleNoData,
    outputResult
} from '../utils/output';
import { getSceneLocationSetting, getSceneLocationName, getSceneLocationDisplay } from '@/lib/scene/utils';
import type {
    GenerateRefsCommandOptions,
    ConfirmRefsCommandOptions,
} from '../utils/tasks';
import { generateRefs, confirmRefs } from '../utils/refs';
import type { TaskInfo } from '../utils/refs';

export type ScenesCommandOptions = ShowCommandOptions;

/**
 * Show scenes for an episode
 */
export async function runScenesCommand(episodeId: string, options: ScenesCommandOptions = {}) {
    const { json = false, output, detailed = false } = options;

    if (!json) {
        printHeader('SHOW SCENES', episodeId);
    }

    try {
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },

            include: {
                story: {
                    select: {
                        scenes: {
                            orderBy: { order: 'asc' },
                            include: {
                                episodeLocation: {
                                    select: {
                                        name: true,
                                        setting: true,
                                        seriesLocationId: true
                                    }
                                },
                                panels: {
                                    select: { id: true }
                                },
                                referenceImage: {
                                    select: {
                                        imageUrl: true,
                                        isConfirmed: true
                                    }
                                }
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

        if (!episode.story?.scenes || episode.story.scenes.length === 0) {
            handleNoData('scenes', 'Run "storia parse" to extract scenes from the story.');
            await prisma.$disconnect();
            return;
        }

        const scenes = episode.story.scenes;
        if (!json) {
            const editingBuffer = (episode as { editingBuffer?: number }).editingBuffer;
            const extra = editingBuffer ? `Target: ${episode.targetDuration}s | Buffer: ${editingBuffer}x` : `Target: ${episode.targetDuration}s`;
            printEpisodeInfo(episode.name, scenes.length, 'scenes', extra);
        }

        // Prepare output data
        const scenesData = scenes.map(scene => ({
            order: scene.order,
            name: scene.name || `Scene ${scene.order + 1}`,
            description: scene.description,
            mood: scene.mood || null,
            // setting removed - location information is now in EpisodeLocation
            locationName: getSceneLocationName(scene),
            locationSetting: getSceneLocationSetting(scene),
            fromSeriesLocation: !!scene.episodeLocation?.seriesLocationId,
            panelCount: scene.panels.length,
            hasReferenceImage: !!scene.referenceImage?.imageUrl && scene.referenceImage.isConfirmed
        }));

        const fullData = {
            episodeId,
            episodeName: episode.name,
            totalScenes: scenes.length,
            scenes: scenesData
        };

        outputResult(fullData, {
            json,
            output,
            formatter: () => {
                printSection('SCENES');

                for (const scene of scenes) {
                    const hasRef = scene.referenceImage?.imageUrl && scene.referenceImage.isConfirmed ? '🖼️ ' : '';
                    const locationName = getSceneLocationDisplay(scene) || 'No Location';
                    const locSrc = scene.episodeLocation?.seriesLocationId ? '(S)' : '';

                    console.log(`\x1b[1m#${scene.order + 1}\x1b[0m ${hasRef} \x1b[36m${scene.name || 'Untitled'}\x1b[0m | @${locationName}${locSrc} | \x1b[33m${scene.panels.length} panels\x1b[0m`);

                    if (detailed) {
                        if (scene.description) console.log(`  Desc: ${scene.description}`);
                        if (scene.mood) console.log(`  Mood: ${scene.mood}`);
                        if (scene.referenceImage?.imageUrl) {
                            console.log(`  Ref Img: ${scene.referenceImage.isConfirmed ? 'Confirmed' : 'Pending'}`);
                        }
                        console.log();
                    } else {
                        if (scene.description) {
                            const brief = scene.description.substring(0, 80).replace(/\n/g, ' ');
                            console.log(`    \x1b[2m${brief}${scene.description.length > 80 ? '...' : ''}\x1b[0m`);
                        }
                    }
                }

                printLegend({
                    '🖼️': 'Confirmed Image'
                });
                if (!detailed) printDetailedHint();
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
 * Generate reference images for scenes that are missing them
 */
export async function runGenerateRefsCommand(
    episodeId: string,
    options: GenerateRefsCommandOptions = {}
) {
    interface SceneTaskInfo extends TaskInfo {
        sceneId: string;
    }

    await generateRefs(
        episodeId,
        options,
        {
            resourceType: 'scene',
            resourceTypePlural: 'scenes',
            fetchEpisode: async (id) => {
                const episode = await prisma.episode.findUnique({
                    where: { id },
                    include: {
                        story: {
                            select: {
                                scenes: {
                                    include: {
                                        referenceImage: true,
                                        episodeLocation: {
                                            select: {
                                                name: true,
                                                setting: true
                                            }
                                        }
                                    },
                                    orderBy: { order: 'asc' }
                                }
                            }
                        }
                    },
                });
                if (!episode?.story?.scenes) return null;
                return {
                    id: episode.id,
                    imageGenModel: episode.imageGenModel,
                    aspectRatio: episode.aspectRatio,
                    resources: episode.story.scenes,
                };
            },
            filterNeedingRefs: (scenes) => {
                return scenes.filter(scene => {
                    const hasConfirmedRef = scene.referenceImage?.isConfirmed;
                    return !hasConfirmedRef;
                });
            },
            getResourceName: (scene) => scene.name || `Scene ${scene.order + 1}`,
            getResourceDisplay: (scene) => {
                const hasUnconfirmed = scene.referenceImage ? ' (has unconfirmed)' : '';
                return `#${scene.order + 1} \x1b[1m${scene.name || 'Untitled'}\x1b[0m${hasUnconfirmed}`;
            },
            createTaskMetadata: (scene, episode) => ({
                sceneId: scene.id,
                description: scene.description,
                setting: getSceneLocationSetting(scene),
                mood: scene.mood,
                imageGenModel: episode.imageGenModel,
                aspectRatio: episode.aspectRatio,
            }),
            getTaskInfo: (scene, taskId): SceneTaskInfo => ({
                id: scene.id,
                name: scene.name || `Scene ${scene.order + 1}`,
                taskId,
                sceneId: scene.id,
            }),
            confirmResource: async (taskInfo) => {
                const scene = await prisma.scene.findUnique({
                    where: { id: taskInfo.sceneId },
                    include: { referenceImage: true }
                });
                if (scene?.referenceImage) {
                    await prisma.sceneReferenceImage.update({
                        where: { id: scene.referenceImage.id },
                        data: { isConfirmed: true },
                    });
                }
            },
            noResourcesMessage: "Run 'storia parse' to extract scenes from the story.",
        }
    );
}

/**
 * Confirm unconfirmed reference images for scenes
 */
export async function runConfirmRefsCommand(
    episodeId: string,
    _options: ConfirmRefsCommandOptions = {}
) {
    await confirmRefs(
        episodeId,
        {
            resourceType: 'scene',
            resourceTypePlural: 'scenes',
            fetchEpisode: async (id) => {
                const episode = await prisma.episode.findUnique({
                    where: { id },
                    include: {
                        story: {
                            select: {
                                scenes: {
                                    include: { referenceImage: true },
                                    orderBy: { order: 'asc' }
                                }
                            }
                        }
                    },
                });
                if (!episode?.story?.scenes) return null;
                return { resources: episode.story.scenes };
            },
            filterNeedingConfirm: (scenes) => {
                return scenes.filter(scene => scene.referenceImage && !scene.referenceImage.isConfirmed);
            },
            getResourceName: (scene) => scene.name || `Scene ${scene.order + 1}`,
            getResourceDisplay: (scene) => {
                return `#${scene.order + 1} \x1b[1m${scene.name || `Scene ${scene.order + 1}`}\x1b[0m`;
            },
            confirmResource: async (scene) => {
                if (!scene.referenceImage) {
                    throw new Error("No reference image found");
                }
                await prisma.sceneReferenceImage.update({
                    where: { id: scene.referenceImage.id },
                    data: { isConfirmed: true },
                });
            },
        }
    );
}
