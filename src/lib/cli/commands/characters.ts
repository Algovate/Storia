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
                        defaultForm: true,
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
        const charactersData = episode.characters.map(char => {
            const f = char.defaultForm;
            const hasReferenceImage = f && (
                !!f.faceSheetImageUrl ||
                !!f.threeViewImageUrl ||
                !!f.actionPoseImageUrl ||
                !!f.outfitDesignImageUrl ||
                !!f.itemDesignImageUrl
            );
            return {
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
                hasReferenceImage,
                fromSeries: !!char.seriesCharacterId,
                seriesCharacterName: char.seriesCharacter?.name || null
            };
        });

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
                    const f = char.defaultForm;
                    const hasReferenceImage = f && (
                        !!f.faceSheetImageUrl ||
                        !!f.threeViewImageUrl ||
                        !!f.actionPoseImageUrl ||
                        !!f.outfitDesignImageUrl ||
                        !!f.itemDesignImageUrl
                    );
                    const role = char.isMain ? '★' : ' ';
                    const source = char.seriesCharacterId ? '(Series)' : '(Ep)';
                    const hasRef = hasReferenceImage ? '🖼️' : ' ';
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
                        defaultForm: true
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

        console.log(`\x1b[33m⚠ Command deprecated: Reference generation is now handled via the web UI and new API.\x1b[0m`);

        await prisma.$disconnect();
        return;

        // DEPRECATED LOGIC - Just return for now to allow build
        console.log("Generate Refs command needs update for new schema. Skipping.");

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
                        defaultForm: true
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

        console.log(`\x1b[33m⚠ Command deprecated: Reference image confirmation is no longer required with the new schema.\x1b[0m`);
        console.log(`Uploaded images are now automatically active.`);

        await prisma.$disconnect();
        return;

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
