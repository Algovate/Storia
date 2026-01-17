import prisma from '@/lib/infra/db';
import {
    ShowCommandOptions,
    printHeader,
    printEpisodeInfo,
    printSection,
    printLegend,
    printDetailedHint,
    handleNoData,
    outputResult
} from '../utils/output';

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
            const extra = (episode as any).editingBuffer ? `Target: ${episode.targetDuration}s | Buffer: ${(episode as any).editingBuffer}x` : `Target: ${episode.targetDuration}s`;
            printEpisodeInfo(episode.name, scenes.length, 'scenes', extra);
        }

        // Prepare output data
        const scenesData = scenes.map(scene => ({
            order: scene.order,
            name: scene.name || `Scene ${scene.order + 1}`,
            description: scene.description,
            mood: scene.mood || null,
            setting: scene.setting || null,
            locationName: scene.episodeLocation?.name || null,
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
                    const locationName = scene.episodeLocation?.name || scene.setting || 'No Location';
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
