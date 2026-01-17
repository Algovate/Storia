import fs from 'node:fs';
import path from 'node:path';
import prisma from '@/lib/infra/db';
import type { ScriptBeat } from '@/types/script';
import {
    printHeader,
    printEpisodeInfo,
    printSection,
    outputResult,
    handleNoData
} from '../utils/output';

export interface ScriptCommandOptions {
    showBeats?: boolean; // Legacy flag, we can map to detailed
    json?: boolean;
    output?: string;
    detailed?: boolean; // Add detailed flag for consistency
}

function parseScriptBeats(raw: string | null | undefined): ScriptBeat[] | null {
    if (!raw) return null;
    try {
        return JSON.parse(raw) as ScriptBeat[];
    } catch {
        console.warn("Failed to parse scriptBeats");
        return null;
    }
}

export async function runScriptCommand(episodeId: string, options: ScriptCommandOptions = {}) {
    const { showBeats = false, json = false, output, detailed = false } = options;
    const showDetailedBeats = showBeats || detailed;

    if (!json) {
        printHeader('SHOW SCRIPT', episodeId);
    }

    try {
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                story: {
                    select: {
                        scriptText: true,
                        scriptBeats: true,
                        scriptDetailLevel: true,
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

        const scriptText = episode.story.scriptText;
        const scriptBeats = parseScriptBeats(episode.story.scriptBeats);
        const detailLevel = episode.story.scriptDetailLevel;

        if (!scriptText && (!scriptBeats || scriptBeats.length === 0)) {
            handleNoData('script', 'No script data found. Run "storia parse" to generate it.');
            process.exit(1);
        }

        if (!json) {
            // Count beats for info
            const count = scriptBeats ? scriptBeats.length : 0;
            const typeLabel = count > 0 ? 'Beats' : 'Lines';
            const countVal = count > 0 ? count : (scriptText ? scriptText.split('\n').length : 0);

            // We can just use "Script" as item type and length of text or beats
            console.log(`Episode: \x1b[36m${episode.name}\x1b[0m`);
            // Custom info line for script
            const info: string[] = [];
            if (detailLevel) info.push(`Level: ${detailLevel}`);
            if (scriptText) info.push(`Length: ${scriptText.length} chars`);
            if (scriptBeats) info.push(`Beats: ${scriptBeats.length}`);
            console.log(`Info:    ${info.join(' | ')}\n`);
        }

        // Prepare output data
        const outputData = {
            episodeId,
            episodeName: episode.name,
            scriptText: scriptText || null,
            scriptBeats: scriptBeats || [],
            detailLevel: detailLevel || null,
        };

        outputResult(outputData, {
            json,
            output,
            formatter: () => {
                if (scriptText) {
                    printSection('SCRIPT TEXT');
                    console.log(scriptText); // Print full text as it's the primary content
                    console.log();
                }

                if (scriptBeats && scriptBeats.length > 0) {
                    printSection(`SCRIPT BEATS (${scriptBeats.length})`);

                    if (showDetailedBeats) {
                        scriptBeats.forEach((beat) => {
                            console.log(`\x1b[1m[${beat.id}] ${beat.title}\x1b[0m`);
                            if (beat.summary) console.log(`  Summary: ${beat.summary}`);
                            if (beat.dialogue) console.log(`  Dialogue: ${beat.dialogue}`);
                            if (beat.emotion) console.log(`  Emotion: ${beat.emotion}`);
                            if (beat.cameraHint) console.log(`  Camera: ${beat.cameraHint}`);
                            if (beat.note) console.log(`  Note: ${beat.note}`);
                            if (beat.reference) console.log(`  Ref: ${beat.reference}`);
                            console.log();
                        });
                    } else {
                        // Summary view
                        scriptBeats.forEach((beat) => {
                            const summary = beat.summary ? ` - ${beat.summary.substring(0, 60)}${beat.summary.length > 60 ? '...' : ''}` : '';
                            console.log(`  \x1b[1m${beat.id.padEnd(3)}\x1b[0m ${beat.title}${summary}`);
                        });
                        console.log("\nUse --detailed (or --beats) to show full beat info.");
                    }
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
