import prisma from '@/lib/infra/db';
import {
    ShowCommandOptions,
    printHeader,
    printSection,
    outputResult
} from '../utils/output';

export type EpisodeCommandOptions = ShowCommandOptions;

/**
 * Show complete episode information
 */
export async function runEpisodeCommand(episodeId: string, options: EpisodeCommandOptions = {}) {
    const { json = false, output } = options;

    if (!json) {
        printHeader('SHOW EPISODE INFO', episodeId);
    }

    try {
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId }
        });

        if (!episode) {
            console.error(`ERROR: Episode not found (ID: ${episodeId})`);
            process.exit(1);
        }

        // Get related counts
        const [series, storyData, characterCount, locationCount, itemCount, panelCount, panelStatuses] = await Promise.all([
            episode.seriesId ? prisma.series.findUnique({ where: { id: episode.seriesId }, select: { id: true, name: true } }) : null,
            prisma.story.findUnique({
                where: { episodeId },
                select: {
                    rawText: true,
                    storySummary: true,
                    scenes: { select: { id: true } }
                }
            }),
            prisma.character.count({ where: { episodeId } }),
            prisma.episodeLocation.count({ where: { episodeId } }),
            prisma.episodeItem.count({ where: { episodeId } }),
            prisma.panel.count({ where: { episodeId } }),
            prisma.panel.groupBy({
                by: ['status'],
                where: { episodeId },
                _count: true
            })
        ]);

        const panelStats = panelStatuses.reduce((acc, item) => {
            acc[item.status] = item._count;
            return acc;
        }, {} as Record<string, number>);

        const episodeData = {
            id: episode.id,
            name: episode.name,
            description: episode.description || null,
            status: episode.status,

            // Series info
            series: series || null,
            episodeNumber: episode.episodeNumber,
            seasonNumber: episode.seasonNumber,
            arcName: episode.arcName,

            // Production settings
            representationType: episode.representationType,
            aspectRatio: episode.aspectRatio,
            targetDuration: episode.targetDuration,
            effectiveDuration: (episode as any).effectiveDuration,
            editingBuffer: (episode as any).editingBuffer,

            // Style settings
            stylePreset: episode.stylePreset || null,
            styleDetail: episode.styleDetail || null,
            cinematicStyle: episode.cinematicStyle || null,

            // Model configuration
            imageGenModel: episode.imageGenModel,
            imageEditModel: episode.imageEditModel || null,
            videoModel: episode.videoModel,
            ttsModel: episode.ttsModel,

            // Features
            highFidelityMode: episode.highFidelityMode,
            imageResolution: episode.imageResolution,
            sandiaoMode: episode.sandiaoMode,
            skipConsistencyCheck: episode.skipConsistencyCheck,
            autoExpandAction: episode.autoExpandAction,

            // Narration
            narrationPreference: episode.narrationPreference,
            narratorVoiceConfig: episode.narratorVoiceConfig,

            // Content counts
            counts: {
                scenes: storyData?.scenes.length || 0,
                characters: characterCount,
                locations: locationCount,
                items: itemCount,
                panels: panelCount
            },

            // Panel status breakdown
            panelStatus: panelStats,

            // Story info
            hasStory: !!storyData,
            storyLength: storyData?.rawText.length || 0,
            hasScript: !!storyData?.storySummary, // Keep hasScript name for backward compatibility

            // Metadata
            createdAt: episode.createdAt,
            updatedAt: episode.updatedAt
        };

        outputResult(episodeData, {
            json,
            output,
            formatter: () => {
                printSection('EPISODE DETAILS');

                // Basic Info (Compact)
                console.log(`\x1b[1m${episode.name}\x1b[0m (ID: ${episode.id})`);
                console.log(`Status: ${episode.status} | Series: ${series ? `${series.name} (#${episode.episodeNumber})` : 'N/A'}`);
                if (episode.description) console.log(`Desc: ${episode.description}`);
                console.log();

                // Settings (Compact)
                const editingBuffer = (episode as any).editingBuffer || 1.0;
                console.log(`\x1b[36mSettings:\x1b[0m ${episode.representationType} | ${episode.aspectRatio} | ${episode.targetDuration}s | Buffer ${editingBuffer}x`);
                console.log(`\x1b[36mModels:\x1b[0m   IMG=${episode.imageGenModel} | VID=${episode.videoModel} | TTS=${episode.ttsModel}`);

                const features: string[] = [];
                if (episode.highFidelityMode) features.push(`HiFi(${episode.imageResolution})`);
                if (episode.sandiaoMode) features.push('Sandiao');
                if (features.length) console.log(`\x1b[36mFeatures:\x1b[0m ${features.join(', ')}`);
                console.log();

                // Content Summary (Grid)
                console.log('\x1b[36mContent:\x1b[0m');
                console.log(`  Scenes:     ${String(storyData?.scenes.length || 0).padEnd(4)}  Characters: ${characterCount}`);
                console.log(`  Locations:  ${String(locationCount).padEnd(4)}  Items:      ${itemCount}`);
                console.log(`  Panels:     ${String(panelCount).padEnd(4)}  (${Object.entries(panelStats).map(([s, c]) => `${s}:${c}`).join(' ')})`);
                console.log();

                // Timestamps (One line)
                console.log(`\x1b[2mCreated: ${episode.createdAt.toISOString().split('T')[0]} | Updated: ${episode.updatedAt.toISOString().split('T')[0]}\x1b[0m`);
            }
        });

    } catch (error) {
        console.error("ERROR:", error instanceof Error ? error.message : String(error));
        process.exit(1);
    } finally {
        await prisma.$disconnect();
    }
}
