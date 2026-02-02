import prisma from '@/lib/infra/db';
import {
    type ShowCommandOptions,
    outputResult
} from '../utils/output';
import {
    type GenerateRefsCommandOptions,
    type ConfirmRefsCommandOptions
} from '../utils/tasks';
import { runResourceShowCommand } from '../utils/resourceShow';

export type CharactersCommandOptions = ShowCommandOptions;

/**
 * Show characters for an episode
 */
export async function runCharactersCommand(episodeId: string, options: CharactersCommandOptions = {}) {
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

        const editingBuffer = (episode as any).editingBuffer;
        const extraInfo = editingBuffer ? `Target: ${episode.targetDuration}s | Buffer: ${editingBuffer}x` : `Target: ${episode.targetDuration}s`;

        await runResourceShowCommand({
            episodeId,
            episodeName: episode.name,
            items: episode.characters,
            itemType: 'character',
            itemTypePlural: 'characters',
            extraInfo,
            options,
            noDataSuggestion: 'Run "storia parse" to extract characters from the story.',
            mapping: (char) => {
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
                    storyRole: char.storyRole || null,
                    hasVoice: !!char.voiceConfig,
                    hasReferenceImage,
                    fromSeries: !!char.seriesCharacterId,
                    seriesCharacterName: char.seriesCharacter?.name || null
                };
            },
            printItem: (char, detailed) => {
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

                const extraInfoStr = [char.gender, char.ageRange].filter(Boolean).join('/');

                console.log(`${role} ${hasRef}${hasVoice} \x1b[1m${char.name}\x1b[0m \x1b[2m${source}\x1b[0m  ${extraInfoStr}`);

                if (detailed) {
                    if (char.storyRole) console.log(`    Role: ${char.storyRole}`);
                    if (char.personality) console.log(`    Personality: ${char.personality}`);
                    if (char.appearance) console.log(`    App: ${char.appearance}`);
                    if (char.clothing) console.log(`    Clothe: ${char.clothing}`);
                    if (char.colors) console.log(`    Colors: ${char.colors}`);
                    console.log();
                } else {
                    const brief = char.appearance.substring(0, 80).replace(/\n/g, ' ');
                    if (brief) console.log(`    \x1b[2m${brief}${char.appearance.length > 80 ? '...' : ''}\x1b[0m`);
                }
            },
            legend: {
                '★': 'Main',
                '🖼️': 'Ref Img',
                '🎙️': 'Voice'
            }
        });

    } catch (error) {
        console.error("ERROR:", error instanceof Error ? error.message : String(error));
        process.exit(1);
    } finally {
        await prisma.$disconnect();
    }
}
