/**
 * Migration script to convert existing voiceId to voiceConfig format
 * 
 * This script should be run after updating the Prisma schema to add the voiceConfig field.
 * It will:
 * 1. Find all characters with voiceId but no voiceConfig
 * 2. Convert voiceId to voiceConfig JSON format
 * 3. Update the database
 * 
 * Run with: npx tsx scripts/migrate-voice-config.ts
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function migrateVoiceConfig() {
    console.log('Starting voiceId to voiceConfig migration...');

    try {
        // Find all characters with voiceId but no voiceConfig
        const characters = await prisma.character.findMany({
            where: {
                voiceId: {
                    not: null,
                },
                OR: [
                    { voiceConfig: null },
                    { voiceConfig: '' }
                ]
            },
        });

        console.log(`Found ${characters.length} characters to migrate`);

        let migratedCount = 0;

        for (const character of characters) {
            if (!character.voiceId) continue;

            // Convert voiceId to voiceConfig format
            const voiceConfig = {
                voiceId: character.voiceId,
            };

            // Update character with voiceConfig
            await prisma.character.update({
                where: { id: character.id },
                data: {
                    voiceConfig: JSON.stringify(voiceConfig),
                },
            });

            migratedCount++;
            console.log(`Migrated character ${character.id} (${character.name}): ${character.voiceId} -> voiceConfig`);
        }

        console.log(`\nMigration completed successfully!`);
        console.log(`Total characters migrated: ${migratedCount}`);
    } catch (error) {
        console.error('Migration failed:', error);
        throw error;
    } finally {
        await prisma.$disconnect();
    }
}

// Run migration
migrateVoiceConfig()
    .then(() => {
        console.log('Migration script finished');
        process.exit(0);
    })
    .catch((error) => {
        console.error('Migration script failed:', error);
        process.exit(1);
    });

