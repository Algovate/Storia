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

export type LocationsCommandOptions = ShowCommandOptions;

/**
 * Show locations for an episode
 */
export async function runLocationsCommand(episodeId: string, options: LocationsCommandOptions = {}) {
    const { json = false, output, detailed = false } = options;

    if (!json) {
        printHeader('SHOW LOCATIONS', episodeId);
    }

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

        if (episode.locations.length === 0) {
            handleNoData('locations', 'Run "storia parse" to extract locations from the story.');
            await prisma.$disconnect();
            return;
        }

        if (!json) {
            const extra = (episode as any).editingBuffer ? `Target: ${episode.targetDuration}s | Buffer: ${(episode as any).editingBuffer}x` : `Target: ${episode.targetDuration}s`;
            printEpisodeInfo(episode.name, episode.locations.length, 'locations', extra);
        }

        const locationsData = episode.locations.map(loc => ({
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
        }));

        const fullData = {
            episodeId,
            episodeName: episode.name,
            totalLocations: episode.locations.length,
            locations: locationsData
        };

        outputResult(fullData, {
            json,
            output,
            formatter: () => {
                printSection('LOCATIONS');

                for (const loc of episode.locations) {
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

                        const sceneIndices = loc.scenes.sort((a, b) => a.order - b.order).map(s => `#${s.order + 1}`).join(', ');
                        if (sceneIndices) console.log(`    Usage: ${sceneIndices}`);
                        // Small spacer if description exists for readability, otherwise tight
                    }
                }

                printLegend({
                    '🖼️': 'Confirmed Img',
                    '📷': 'Unconfirmed Img'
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
