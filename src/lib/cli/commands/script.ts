import prisma from '@/lib/infra/db';
import {
    printHeader,
    printSection,
    outputResult,
    handleNoData
} from '../utils/output';

export interface ScriptCommandOptions {
    json?: boolean;
    output?: string;
    detailed?: boolean;
}

export async function runScriptCommand(episodeId: string, options: ScriptCommandOptions = {}) {
    const { json = false, output, detailed = false } = options;

    if (!json) {
        printHeader('SHOW SCRIPT', episodeId);
    }

    try {
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                story: {
                    select: {
                        storySummary: true,
                    }
                },
            }
        });

        if (!episode) {
            console.error(`ERROR: Episode not found (ID: ${episodeId})`);
            process.exit(1);
        }

        if (!episode.story) {
            handleNoData('script', 'Please parse the story first.');
            process.exit(1);
        }

        const storySummary = episode.story.storySummary;

        if (!storySummary) {
            handleNoData('script', 'No story summary found. Run "storia parse" to generate it.');
            process.exit(1);
        }

        if (!json) {
            console.log(`Episode: \x1b[36m${episode.name}\x1b[0m`);
            console.log(`Info:    Length: ${storySummary.length} chars\n`);
        }

        // Prepare output data
        const outputData = {
            episodeId,
            episodeName: episode.name,
            storySummary: storySummary || null,
        };

        outputResult(outputData, {
            json,
            output,
            formatter: () => {
                if (storySummary) {
                    printSection('STORY SUMMARY');
                    console.log(storySummary);
                    console.log();
                }
            }
        });

    } catch (error) {
        console.error("ERROR:", error instanceof Error ? error.message : String(error));
        process.exit(1);
    } finally {
        await prisma.$disconnect();
    }
}
