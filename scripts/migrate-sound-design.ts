/**
 * Migration script: Migrate existing sfxType and bgmMood to soundDesignSpec
 * 
 * This script:
 * 1. Reads all panels with sfxType or bgmMood
 * 2. Creates soundDesignSpec from existing data
 * 3. Updates panels with new soundDesignSpec
 * 4. Preserves backward compatibility (keeps old fields)
 * 
 * Run with: npx tsx scripts/migrate-sound-design.ts
 */

import { PrismaClient } from "@prisma/client";
import { parseSoundDesignSpec, serializeSoundDesignSpec } from "../src/lib/soundDesign";
import type { SoundDesignSpec, BGMPlan } from "../src/types/episode";

const prisma = new PrismaClient();

async function migrateSoundDesign() {
    console.log("Starting sound design migration...");

    try {
        // Find all panels with sfxType or bgmMood
        // Note: We check for soundDesignSpec being null or empty string
        const allPanels = await prisma.panel.findMany({
            where: {
                OR: [
                    { sfxType: { not: null } },
                    { bgmMood: { not: null } },
                ],
            },
        });

        // Filter panels that don't have soundDesignSpec yet
        const panels = allPanels.filter(
            (p) => !p.soundDesignSpec || p.soundDesignSpec.trim() === ""
        );

        console.log(`Found ${panels.length} panels to migrate`);

        let migrated = 0;
        let skipped = 0;

        for (const panel of panels) {
            try {
                // Create sound design spec from existing data
                const spec: SoundDesignSpec = {};

                // Migrate BGM mood
                if (panel.bgmMood) {
                    const bgmPlan: BGMPlan = {
                        mood: panel.bgmMood,
                    };
                    spec.bgm = bgmPlan;
                }

                // Migrate SFX type (if exists, create a sound effect trigger)
                if (panel.sfxType) {
                    spec.soundEffects = [
                        {
                            type: panel.sfxType,
                            triggerTime: (panel.videoDuration || 5.0) * 0.5, // Default to middle of panel
                            intensity: "medium",
                            description: `Migrated from sfxType: ${panel.sfxType}`,
                        },
                    ];
                }

                // Only update if we have something to migrate
                if (spec.bgm || spec.soundEffects) {
                    const serialized = serializeSoundDesignSpec(spec);
                    if (serialized) {
                        await prisma.panel.update({
                            where: { id: panel.id },
                            data: { soundDesignSpec: serialized },
                        });
                        migrated++;
                        console.log(`✓ Migrated panel ${panel.id} (order: ${panel.order})`);
                    } else {
                        skipped++;
                        console.log(`⚠ Skipped panel ${panel.id} (order: ${panel.order}) - failed to serialize`);
                    }
                } else {
                    skipped++;
                    console.log(`⚠ Skipped panel ${panel.id} (order: ${panel.order}) - no data to migrate`);
                }
            } catch (error) {
                console.error(`✗ Error migrating panel ${panel.id}:`, error);
                skipped++;
            }
        }

        console.log("\nMigration complete!");
        console.log(`  Migrated: ${migrated}`);
        console.log(`  Skipped: ${skipped}`);
        console.log(`  Total: ${panels.length}`);

        // Verify migration
        const verifyPanels = await prisma.panel.findMany({
            where: {
                OR: [
                    { sfxType: { not: null } },
                    { bgmMood: { not: null } },
                ],
                soundDesignSpec: { not: null },
            },
        });

        console.log(`\nVerification: ${verifyPanels.length} panels now have soundDesignSpec`);
    } catch (error) {
        console.error("Migration failed:", error);
        throw error;
    } finally {
        await prisma.$disconnect();
    }
}

// Run migration
migrateSoundDesign()
    .then(() => {
        console.log("Migration script completed successfully");
        process.exit(0);
    })
    .catch((error) => {
        console.error("Migration script failed:", error);
        process.exit(1);
    });

