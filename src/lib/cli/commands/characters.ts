import prisma from '@/lib/infra/db';
import { AsyncTaskType } from '@prisma/client';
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
import {
    type GenerateRefsCommandOptions,
    type ConfirmRefsCommandOptions,
    waitForTaskCompletion
} from '../utils/tasks';

export type CharactersCommandOptions = ShowCommandOptions;

/**
 * Show characters for an episode
 */
export async function runCharactersCommand(episodeId: string, options: CharactersCommandOptions = {}) {
    const { json = false, output, detailed = false } = options;

    if (!json) {
        printHeader('SHOW CHARACTERS', episodeId);
    }

    try {
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                characters: {
                    orderBy: [
                        { isMain: 'desc' },
                        { name: 'asc' }
                    ],
                    include: {
                        referenceImages: {
                            where: { isConfirmed: true },
                            select: { imageUrl: true, imageType: true }
                        },
                        seriesCharacter: {
                            select: { name: true }
                        }
                    }
                }
            }
        });

        if (!episode) {
            console.error(`ERROR: Episode not found (ID: ${episodeId})`);
            process.exit(1);
        }

        if (episode.characters.length === 0) {
            handleNoData('characters', 'Run "storia parse" to extract characters from the story.');
            await prisma.$disconnect();
            return;
        }

        if (!json) {
            const editingBuffer = (episode as { editingBuffer?: number }).editingBuffer;
            const extra = editingBuffer ? `Target: ${episode.targetDuration}s | Buffer: ${editingBuffer}x` : `Target: ${episode.targetDuration}s`;
            printEpisodeInfo(episode.name, episode.characters.length, 'characters', extra);
        }

        // Prepare data
        const charactersData = episode.characters.map(char => ({
            name: char.name,
            isMain: char.isMain,
            gender: char.gender || null,
            ageRange: char.ageRange || null,
            appearance: char.appearance,
            clothing: char.clothing,
            colors: char.colors,
            personality: char.personality || null,
            profession: char.profession || null,
            storyRole: char.storyRole || null,
            background: char.background || null,
            hasVoice: !!char.voiceConfig,
            hasReferenceImage: char.referenceImages.length > 0,
            fromSeries: !!char.seriesCharacterId,
            seriesCharacterName: char.seriesCharacter?.name || null
        }));

        const fullData = {
            episodeId,
            episodeName: episode.name,
            totalCharacters: episode.characters.length,
            characters: charactersData
        };

        // Output
        outputResult(fullData, {
            json,
            output,
            formatter: () => {
                printSection('CHARACTERS');

                for (const char of episode.characters) {
                    const role = char.isMain ? '★' : ' ';
                    const source = char.seriesCharacterId ? '(Series)' : '(Ep)';
                    const hasRef = char.referenceImages.length > 0 ? '🖼️' : ' ';
                    const hasVoice = char.voiceConfig ? '🎙️' : ' ';

                    const genderAge = [char.gender, char.ageRange].filter(Boolean).join('/');
                    const extraInfo = [genderAge, char.profession].filter(Boolean).join(' | ');

                    console.log(`${role} ${hasRef}${hasVoice} \x1b[1m${char.name}\x1b[0m \x1b[2m${source}\x1b[0m  ${extraInfo}`);

                    if (detailed) {
                        if (char.storyRole) console.log(`    Role: ${char.storyRole}`);
                        if (char.personality) console.log(`    Personality: ${char.personality}`);
                        if (char.appearance) console.log(`    App: ${char.appearance}`);
                        if (char.clothing) console.log(`    Clothe: ${char.clothing}`);
                        if (char.colors) console.log(`    Colors: ${char.colors}`);
                        if (char.background) console.log(`    Background: ${char.background}`);
                        console.log();
                    } else {
                        const brief = char.appearance.substring(0, 80).replace(/\n/g, ' ');
                        if (brief) console.log(`    \x1b[2m${brief}${char.appearance.length > 80 ? '...' : ''}\x1b[0m`);
                    }
                }

                printLegend({
                    '★': 'Main',
                    '🖼️': 'Ref Img',
                    '🎙️': 'Voice'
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
 * Generate reference images for characters that are missing them
 */
export async function runGenerateRefsCommand(
    episodeId: string,
    options: GenerateRefsCommandOptions = {}
) {
    const { wait = false, timeout = 600, autoConfirm = false } = options;

    try {
        // Fetch episode with characters and series info
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                characters: {
                    include: {
                        referenceImages: true
                    },
                    orderBy: [
                        { isMain: 'desc' },
                        { name: 'asc' }
                    ]
                },
                series: {
                    select: {
                        styleReferenceImages: true,
                        imageGenModel: true,
                    },
                },
            },
        });

        if (!episode) {
            console.error(`ERROR: Episode not found (ID: ${episodeId})`);
            process.exit(1);
        }

        if (episode.characters.length === 0) {
            console.error(`ERROR: No characters found for episode ${episodeId}`);
            console.error("Run 'storia parse' to extract characters from the story.");
            process.exit(1);
        }

        // Find characters missing reference images (no images or no confirmed images)
        const charactersNeedingRefs = episode.characters.filter(char => {
            const hasConfirmedRef = char.referenceImages.some(img => img.isConfirmed);
            return !hasConfirmedRef;
        });

        if (charactersNeedingRefs.length === 0) {
            console.log(`\x1b[32m✓ All characters already have confirmed reference images\x1b[0m`);
            await prisma.$disconnect();
            return;
        }

        console.log(`\n\x1b[36mGenerating Reference Images for Episode [${episodeId}]\x1b[0m`);
        console.log(`Found ${charactersNeedingRefs.length} character(s) needing reference images:\n`);

        // Display characters that need refs
        for (const char of charactersNeedingRefs) {
            const role = char.isMain ? '★' : ' ';
            const hasUnconfirmed = char.referenceImages.length > 0 ? ' (has unconfirmed)' : '';
            console.log(`  ${role} \x1b[1m${char.name}\x1b[0m${hasUnconfirmed}`);
        }
        console.log();

        // Find style reference images (same logic as API)
        let styleReferenceImageUrls: string[] | undefined;
        let styleRefCharId: string | undefined;

        // 1. Try series-level style reference images
        if (episode.series?.styleReferenceImages) {
            try {
                const seriesRefImages = JSON.parse(episode.series.styleReferenceImages) as Array<{ imageUrl: string; thumbnailUrl?: string | null }>;
                if (seriesRefImages && seriesRefImages.length > 0) {
                    styleReferenceImageUrls = seriesRefImages.map(img => img.imageUrl);
                }
            } catch (e) {
                console.warn("Failed to parse series styleReferenceImages:", e);
            }
        }

        // 2. If no series reference images, try episode-level confirmed character images
        if (!styleReferenceImageUrls || styleReferenceImageUrls.length === 0) {
            const allCharacters = await prisma.character.findMany({
                where: { episodeId },
                include: { referenceImages: true },
            });

            const getConfirmedImage = (c: { referenceImages: Array<{ isConfirmed: boolean; imageUrl?: string | null }> }) =>
                c.referenceImages.find((img) => img.isConfirmed);

            // Try to find Main Character with confirmed image
            const mainChar = allCharacters.find(c => c.isMain && getConfirmedImage(c));
            if (mainChar) {
                const img = getConfirmedImage(mainChar);
                if (img?.imageUrl) {
                    styleReferenceImageUrls = [img.imageUrl];
                    styleRefCharId = mainChar.id;
                }
            }

            // If no main char ref found, use ANY other confirmed character
            if (!styleReferenceImageUrls || styleReferenceImageUrls.length === 0) {
                const otherChar = allCharacters.find(c => getConfirmedImage(c));
                if (otherChar) {
                    const img = getConfirmedImage(otherChar);
                    if (img?.imageUrl) {
                        styleReferenceImageUrls = [img.imageUrl];
                        styleRefCharId = otherChar.id;
                    }
                }
            }
        }

        // Create tasks for each character
        const tasks: Array<{ characterId: string; characterName: string; taskId: string }> = [];

        for (const char of charactersNeedingRefs) {
            const task = await prisma.asyncTask.create({
                data: {
                    episodeId,
                    type: AsyncTaskType.IMAGE_GENERATION,
                    status: "PENDING",
                    metadata: JSON.stringify({
                        subType: "CHARACTER_REF",
                        characterId: char.id,
                        characterName: char.name,
                        appearance: char.appearance,
                        clothing: char.clothing,
                        colors: char.colors,
                        styleReferenceImageUrls,
                        styleRefCharId,
                        isMain: char.isMain,
                        hasExistingRef: char.referenceImages.length > 0,
                        imageGenModel: episode.series?.imageGenModel || undefined,
                        imageType: "sheet"
                    }),
                },
            });

            tasks.push({
                characterId: char.id,
                characterName: char.name,
                taskId: task.id
            });
        }

        console.log(`Created ${tasks.length} task(s) for reference image generation.\n`);

        if (wait) {
            // Wait for all tasks to complete
            const results: Array<{ characterName: string; success: boolean; error?: string }> = [];

            for (let i = 0; i < tasks.length; i++) {
                const task = tasks[i];
                console.log(`\n[${i + 1}/${tasks.length}] Processing: ${task.characterName}`);

                try {
                    await waitForTaskCompletion(task.taskId, timeout, `Reference image for ${task.characterName}`);

                    // If auto-confirm is enabled, confirm the generated image
                    if (autoConfirm) {
                        const character = await prisma.character.findUnique({
                            where: { id: task.characterId },
                            include: { referenceImages: true }
                        });

                        if (character && character.referenceImages.length > 0) {
                            // Find the latest (most recent) reference image
                            const latestImage = character.referenceImages.sort(
                                (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
                            )[0];

                            // Unconfirm all others and confirm the latest
                            await prisma.referenceImage.updateMany({
                                where: {
                                    characterId: task.characterId,
                                    id: { not: latestImage.id },
                                },
                                data: { isConfirmed: false },
                            });

                            await prisma.referenceImage.update({
                                where: { id: latestImage.id },
                                data: { isConfirmed: true },
                            });

                            console.log(`  \x1b[32m✓ Auto-confirmed reference image\x1b[0m`);
                        }
                    }

                    results.push({ characterName: task.characterName, success: true });
                } catch (error) {
                    const message = error instanceof Error ? error.message : String(error);
                    console.error(`  \x1b[31m✗ Failed: ${message}\x1b[0m`);
                    results.push({ characterName: task.characterName, success: false, error: message });
                }
            }

            // Summary
            console.log(`\n${"=".repeat(60)}`);
            const successCount = results.filter(r => r.success).length;
            const failCount = results.filter(r => !r.success).length;

            if (failCount === 0) {
                console.log(`\x1b[32m✓ Successfully generated reference images for ${successCount} character(s)\x1b[0m`);
            } else {
                console.log(`\x1b[33m⚠ Completed: ${successCount} succeeded, ${failCount} failed\x1b[0m`);
                for (const result of results) {
                    if (!result.success) {
                        console.log(`  \x1b[31m✗ ${result.characterName}: ${result.error}\x1b[0m`);
                    }
                }
                process.exit(1);
            }
        } else {
            console.log(`Tasks are running in the background.`);
            console.log(`Use --wait flag to wait for completion.`);
            if (autoConfirm) {
                console.log(`\x1b[33mNote: --auto-confirm requires --wait to be effective\x1b[0m`);
            }
        }
    } catch (error) {
        console.error(
            "ERROR:",
            error instanceof Error ? error.message : String(error),
        );
        process.exit(1);
    } finally {
        await prisma.$disconnect();
    }
}

/**
 * Confirm unconfirmed reference images for characters
 */
export async function runConfirmRefsCommand(
    episodeId: string,
    _options: ConfirmRefsCommandOptions = {}
) {
    try {
        // Fetch episode with characters
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                characters: {
                    include: {
                        referenceImages: {
                            orderBy: { createdAt: 'desc' }
                        }
                    },
                    orderBy: [
                        { isMain: 'desc' },
                        { name: 'asc' }
                    ]
                }
            },
        });

        if (!episode) {
            console.error(`ERROR: Episode not found (ID: ${episodeId})`);
            process.exit(1);
        }

        if (episode.characters.length === 0) {
            console.error(`ERROR: No characters found for episode ${episodeId}`);
            process.exit(1);
        }

        // Find characters with unconfirmed reference images
        const charactersNeedingConfirm = episode.characters.filter(char => {
            const hasUnconfirmed = char.referenceImages.some(img => !img.isConfirmed);
            const hasConfirmed = char.referenceImages.some(img => img.isConfirmed);
            return hasUnconfirmed && !hasConfirmed;
        });

        if (charactersNeedingConfirm.length === 0) {
            console.log(`\x1b[32m✓ All characters already have confirmed reference images\x1b[0m`);
            await prisma.$disconnect();
            return;
        }

        console.log(`\n\x1b[36mConfirming Reference Images for Episode [${episodeId}]\x1b[0m`);
        console.log(`Found ${charactersNeedingConfirm.length} character(s) with unconfirmed reference images:\n`);

        let confirmedCount = 0;
        const errors: Array<{ characterName: string; error: string }> = [];

        for (const char of charactersNeedingConfirm) {
            const role = char.isMain ? '★' : ' ';
            console.log(`  ${role} \x1b[1m${char.name}\x1b[0m`);

            try {
                // Find the latest (most recent) reference image
                const latestImage = char.referenceImages[0]; // Already sorted by createdAt desc

                if (!latestImage) {
                    throw new Error("No reference images found");
                }

                // Unconfirm all others and confirm the latest
                await prisma.referenceImage.updateMany({
                    where: {
                        characterId: char.id,
                        id: { not: latestImage.id },
                    },
                    data: { isConfirmed: false },
                });

                await prisma.referenceImage.update({
                    where: { id: latestImage.id },
                    data: { isConfirmed: true },
                });

                console.log(`    \x1b[32m✓ Confirmed reference image\x1b[0m`);
                confirmedCount++;
            } catch (error) {
                const message = error instanceof Error ? error.message : String(error);
                console.error(`    \x1b[31m✗ Failed: ${message}\x1b[0m`);
                errors.push({ characterName: char.name, error: message });
            }
        }

        // Check if all characters now have confirmed images to update episode status
        const allCharacters = await prisma.character.findMany({
            where: { episodeId },
            include: { referenceImages: true },
        });

        const allConfirmed = allCharacters.every(c =>
            c.referenceImages.some(img => img.isConfirmed)
        );

        if (allConfirmed) {
            await prisma.episode.update({
                where: { id: episodeId },
                data: { status: "REF_READY" },
            });
            console.log(`\n\x1b[32m✓ Episode status updated to REF_READY\x1b[0m`);
        }

        // Summary
        console.log(`\n${"=".repeat(60)}`);
        if (errors.length === 0) {
            console.log(`\x1b[32m✓ Successfully confirmed reference images for ${confirmedCount} character(s)\x1b[0m`);
        } else {
            console.log(`\x1b[33m⚠ Completed: ${confirmedCount} succeeded, ${errors.length} failed\x1b[0m`);
            for (const err of errors) {
                console.log(`  \x1b[31m✗ ${err.characterName}: ${err.error}\x1b[0m`);
            }
            process.exit(1);
        }
    } catch (error) {
        console.error(
            "ERROR:",
            error instanceof Error ? error.message : String(error),
        );
        process.exit(1);
    } finally {
        await prisma.$disconnect();
    }
}
