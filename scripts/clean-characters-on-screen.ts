/**
 * Script to clean up incorrect charactersOnScreen data in panels
 * 
 * This script analyzes panels and removes character names that don't match
 * the actual characters defined in the episode.
 * 
 * Usage:
 *   npx tsx scripts/clean-characters-on-screen.ts [episodeId]
 * 
 * If no episodeId is provided, it will process all episodes.
 */

import prisma from '../src/lib/infra/db';

/**
 * Parse string array from raw value (JSON array or comma/newline-separated)
 */
function parseStringArray(raw?: string | null): string[] {
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
            return parsed.map((item) => String(item).trim()).filter(Boolean);
        }
    } catch { }
    return raw.split(/[\n,]/).map(item => item.trim()).filter(Boolean);
}

interface CleanupStats {
    totalPanels: number;
    panelsWithChanges: number;
    charactersRemoved: { [key: string]: number };
}

async function cleanPanelCharacters(episodeId: string): Promise<CleanupStats> {
    const stats: CleanupStats = {
        totalPanels: 0,
        panelsWithChanges: 0,
        charactersRemoved: {}
    };

    // Get all valid character names for this episode
    const episode = await prisma.episode.findUnique({
        where: { id: episodeId },
        select: {
            id: true,
            name: true,
            characters: {
                select: { name: true }
            }
        }
    });

    if (!episode) {
        console.error(`Episode ${episodeId} not found`);
        return stats;
    }

    const validCharacterNames = new Set(episode.characters.map(c => c.name));
    console.log(`\nEpisode: ${episode.name}`);
    console.log(`Valid characters (${validCharacterNames.size}):`, Array.from(validCharacterNames).join(', '));

    // Get all panels in this episode
    const panels = await prisma.panel.findMany({
        where: { episodeId },
        select: {
            id: true,
            order: true,
            action: true,
            charactersOnScreen: true
        },
        orderBy: { order: 'asc' }
    });

    stats.totalPanels = panels.length;
    console.log(`\nProcessing ${panels.length} panels...`);

    for (const panel of panels) {
        if (!panel.charactersOnScreen) continue;

        const currentChars = parseStringArray(panel.charactersOnScreen);
        const validChars = currentChars.filter(name => validCharacterNames.has(name));
        const removedChars = currentChars.filter(name => !validCharacterNames.has(name));

        if (removedChars.length > 0) {
            stats.panelsWithChanges++;

            // Track removed characters
            removedChars.forEach(name => {
                stats.charactersRemoved[name] = (stats.charactersRemoved[name] || 0) + 1;
            });

            // Update panel with cleaned character list
            const newCharactersOnScreen = validChars.length > 0
                ? JSON.stringify(validChars)
                : null;

            await prisma.panel.update({
                where: { id: panel.id },
                data: { charactersOnScreen: newCharactersOnScreen }
            });

            console.log(`  Panel #${panel.order}: Removed ${removedChars.join(', ')} -> Kept ${validChars.join(', ') || '(none)'}`);
        }
    }

    return stats;
}

async function main() {
    const targetEpisodeId = process.argv[2];

    if (targetEpisodeId) {
        // Process single episode
        console.log(`Processing single episode: ${targetEpisodeId}`);
        const stats = await cleanPanelCharacters(targetEpisodeId);

        console.log('\n=== Cleanup Summary ===');
        console.log(`Total panels: ${stats.totalPanels}`);
        console.log(`Panels modified: ${stats.panelsWithChanges}`);
        console.log('\nCharacters removed:');
        Object.entries(stats.charactersRemoved).forEach(([name, count]) => {
            console.log(`  ${name}: ${count} occurrences`);
        });
    } else {
        // Process all episodes
        console.log('Processing all episodes...\n');

        const episodes = await prisma.episode.findMany({
            select: { id: true, name: true }
        });

        const globalStats: CleanupStats = {
            totalPanels: 0,
            panelsWithChanges: 0,
            charactersRemoved: {}
        };

        for (const episode of episodes) {
            console.log(`\n${'='.repeat(60)}`);
            const stats = await cleanPanelCharacters(episode.id);

            // Aggregate stats
            globalStats.totalPanels += stats.totalPanels;
            globalStats.panelsWithChanges += stats.panelsWithChanges;
            Object.entries(stats.charactersRemoved).forEach(([name, count]) => {
                globalStats.charactersRemoved[name] = (globalStats.charactersRemoved[name] || 0) + count;
            });
        }

        console.log(`\n${'='.repeat(60)}`);
        console.log('\n=== GLOBAL CLEANUP SUMMARY ===');
        console.log(`Episodes processed: ${episodes.length}`);
        console.log(`Total panels: ${globalStats.totalPanels}`);
        console.log(`Panels modified: ${globalStats.panelsWithChanges}`);
        console.log('\nAll characters removed across all episodes:');
        Object.entries(globalStats.charactersRemoved)
            .sort((a, b) => b[1] - a[1])
            .forEach(([name, count]) => {
                console.log(`  ${name}: ${count} occurrences`);
            });
    }

    console.log('\n✅ Cleanup complete!');
}

main()
    .catch((e) => {
        console.error('Error running cleanup script:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
