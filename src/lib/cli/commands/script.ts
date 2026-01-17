import fs from 'node:fs';
import path from 'node:path';
import prisma from '@/lib/infra/db';
import type { ScriptBeat } from '@/types/script';

export interface ScriptCommandOptions {
    showBeats?: boolean;
    json?: boolean;
    output?: string;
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
    const { showBeats = false, json = false, output } = options;

    console.log("=== SHOW SCRIPT TEXT ===");
    console.log(`Episode: ${episodeId}\n`);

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
            console.error(`ERROR: No story found for episode ${episodeId}`);
            console.error("Please parse the story first.");
            process.exit(1);
        }

        const scriptText = episode.story.scriptText;
        const scriptBeats = parseScriptBeats(episode.story.scriptBeats);
        const detailLevel = episode.story.scriptDetailLevel;

        if (!scriptText && (!scriptBeats || scriptBeats.length === 0)) {
            console.error(`ERROR: No script data found for episode ${episodeId}`);
            console.error("Please generate the script first by parsing the story.");
            process.exit(1);
        }

        // Prepare output data
        const outputData = {
            episodeId,
            episodeName: episode.name,
            scriptText: scriptText || null,
            scriptBeats: scriptBeats || [],
            detailLevel: detailLevel || null,
        };

        // Output in JSON format
        if (json) {
            const jsonOutput = JSON.stringify(outputData, null, 2);
            if (output) {
                const outputDir = path.dirname(output);
                if (!fs.existsSync(outputDir)) {
                    fs.mkdirSync(outputDir, { recursive: true });
                }
                fs.writeFileSync(output, jsonOutput, 'utf-8');
                console.log(`Script data saved to: ${output}`);
            } else {
                console.log(jsonOutput);
            }
        } else {
            // Human-readable format
            console.log(`Episode: ${episode.name}`);
            console.log(`Episode ID: ${episodeId}`);
            if (detailLevel) {
                console.log(`Detail Level: ${detailLevel}`);
            }
            console.log();

            if (scriptText) {
                console.log("=== SCRIPT TEXT ===");
                console.log(scriptText);
                console.log();
            }

            if (scriptBeats && scriptBeats.length > 0) {
                console.log(`=== SCRIPT BEATS (${scriptBeats.length}) ===`);
                
                if (showBeats) {
                    // Show detailed beats
                    scriptBeats.forEach((beat) => {
                        console.log(`\n[${beat.id}] ${beat.title}`);
                        if (beat.summary) {
                            console.log(`  Summary: ${beat.summary}`);
                        }
                        if (beat.dialogue) {
                            console.log(`  Dialogue: ${beat.dialogue}`);
                        }
                        if (beat.emotion) {
                            console.log(`  Emotion: ${beat.emotion}`);
                        }
                        if (beat.cameraHint) {
                            console.log(`  Camera: ${beat.cameraHint}`);
                        }
                        if (beat.note) {
                            console.log(`  Note: ${beat.note}`);
                        }
                        if (beat.reference) {
                            const refPreview = beat.reference.length > 100 
                                ? `${beat.reference.substring(0, 100)}...` 
                                : beat.reference;
                            console.log(`  Reference: ${refPreview}`);
                        }
                    });
                } else {
                    // Show summary only
                    scriptBeats.forEach((beat) => {
                        const summaryPart = beat.summary 
                            ? (beat.summary.length > 60 
                                ? ` - ${beat.summary.substring(0, 60)}...` 
                                : ` - ${beat.summary}`)
                            : '';
                        console.log(`  ${beat.id}: ${beat.title}${summaryPart}`);
                    });
                    console.log("\nUse --beats flag to show detailed beat information.");
                }
                console.log();
            } else {
                console.log("No script beats found.");
            }

            // Save to file if output is specified
            if (output) {
                const outputDir = path.dirname(output);
                if (!fs.existsSync(outputDir)) {
                    fs.mkdirSync(outputDir, { recursive: true });
                }
                fs.writeFileSync(output, JSON.stringify(outputData, null, 2), 'utf-8');
                console.log(`Script data saved to: ${output}`);
            }
        }

    } catch (error) {
        console.error("ERROR:", error);
        process.exit(1);
    } finally {
        await prisma.$disconnect();
    }
}
