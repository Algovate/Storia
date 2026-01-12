
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
    console.log("Starting location backfill...");

    const episodes = await prisma.episode.findMany({
        include: {
            story: {
                include: {
                    scenes: true
                }
            }
        }
    });

    console.log(`Found ${episodes.length} episodes.`);

    for (const episode of episodes) {
        if (!episode.story) {
            console.log(`Skipping episode ${episode.id} (no story)`);
            continue;
        }

        console.log(`Processing episode ${episode.id} (${episode.name})...`);
        const uniqueSettings = new Set<string>();
        const settingToScenes = new Map<string, string[]>();

        for (const scene of episode.story.scenes) {
            if (scene.setting) {
                const setting = scene.setting.trim();
                if (setting) {
                    uniqueSettings.add(setting);
                    const list = settingToScenes.get(setting) || [];
                    list.push(scene.id);
                    settingToScenes.set(setting, list);
                }
            }
        }

        if (uniqueSettings.size === 0) {
            console.log("  No settings found, skipping.");
            continue;
        }

        // Fetch existing
        const existingLocations = await prisma.episodeLocation.findMany({
            where: { episodeId: episode.id }
        });
        const existingNames = new Set(existingLocations.map(l => l.setting || l.name));

        let created = 0;

        for (const setting of uniqueSettings) {
            if (existingNames.has(setting)) continue;

            const newLoc = await prisma.episodeLocation.create({
                data: {
                    episodeId: episode.id,
                    name: setting,
                    setting: setting,
                    description: `Auto-generated from scene setting`,
                }
            });
            created++;

            // Link scenes
            const sceneIds = settingToScenes.get(setting) || [];
            if (sceneIds.length > 0) {
                await prisma.scene.updateMany({
                    where: { id: { in: sceneIds } },
                    data: { episodeLocationId: newLoc.id }
                });
            }
        }
        console.log(`  Created ${created} new locations.`);
    }

    console.log("Done.");
}

main()
    .catch(e => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
