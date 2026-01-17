import fs from 'node:fs';
import path from 'node:path';
import prisma from '@/lib/infra/db';
import { generateEpisodeShotTimelines } from '@/lib/ai/episodeShotTimelinePlanner';

export interface TimelineCommandOptions {
    dryRun?: boolean;
    model?: string;
}

export async function runTimelineCommand(episodeId: string, options: TimelineCommandOptions) {
    const { dryRun, model } = options;

    console.log("=== EPISODE-WIDE SHOT TIMELINE GENERATION ===");
    console.log(`Episode: ${episodeId}`);
    console.log(`Dry Run: ${dryRun}\n`);

    try {
        // Fetch episode with all panels, characters, series, and story
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                panels: {
                    orderBy: { order: 'asc' },
                    include: {
                        scene: {
                            include: {
                                episodeLocation: true,
                            }
                        },
                        items: true,
                    }
                },
                story: true,
                series: true,
                characters: true,
            }
        });

        if (!episode) {
            console.error(`ERROR: Episode not found (ID: ${episodeId})`);
            process.exit(1);
        }

        console.log(`Episode: ${episode.name}`);
        if (episode.series?.name) console.log(`Series: ${episode.series.name}`);
        console.log(`Total panels: ${episode.panels.length}`);
        console.log(`Characters: ${episode.characters.length}`);
        console.log(`Story length: ${episode.story?.rawText?.length || 0} chars\n`);

        // Prepare panel inputs with enriched info
        const panelInputs = episode.panels.map(panel => ({
            id: panel.id,
            order: panel.order,
            action: panel.action || "",
            sceneDescription: panel.scene?.episodeLocation?.setting || null,
            emotion: panel.emotion || null,
            dialogue: panel.dialogue || null,
            narration: panel.narration || null,
            cameraMotion: panel.cameraMotion || null,
            cameraType: panel.cameraType || null,
            cameraAngle: panel.cameraAngle || null,
            rhythmTag: panel.rhythmTag || null,
            duration: panel.targetVideoDuration ?? panel.videoDuration ?? 4,
            items: panel.items.map(i => i.name),
        }));

        // Prepare character info  
        const characters = episode.characters.map(char => ({
            name: char.name,
            role: char.isMain ? 'protagonist' as const : 'supporting' as const,
            emotionArc: null,
            appearance: char.appearance,
            clothing: char.clothing,
            personality: char.personality,
            ageRange: char.ageRange,
            gender: char.gender,
        }));

        console.log("Generating shot timelines for all panels (single AI call)...");
        const startTime = Date.now();

        const result = await generateEpisodeShotTimelines({
            episodeId,
            episodeName: episode.name,
            panels: panelInputs,
            // Episode context
            episodeDescription: episode.description || null,
            toneGuideline: episode.toneGuideline || null,
            cinematicStyle: episode.cinematicStyle || null,
            // Series context
            seriesName: episode.series?.name || null,
            seriesGenre: episode.series?.description || null,
            // Story and characters
            fullStory: episode.story?.rawText || null,
            scriptBeats: episode.story?.scriptBeats || null,
            characters: characters.length > 0 ? characters : undefined,
            dryRun,
            model,
        });

        const elapsedTime = Date.now() - startTime;
        console.log(`✓ AI generation completed in ${elapsedTime}ms\n`);

        if (result.panels.length > 0) {
            // Calculate Statistics
            let totalDuration = 0;
            const phaseDurations: number[] = [];

            result.panels.forEach(p => {
                const lastPhase = p.plan.phases[p.plan.phases.length - 1];
                const panelDuration = lastPhase ? lastPhase.endTime : 0;
                totalDuration += panelDuration;

                p.plan.phases.forEach(phase => {
                    const dur = phase.endTime - phase.startTime;
                    phaseDurations.push(dur);
                });
            });

            const minPhase = phaseDurations.length ? Math.min(...phaseDurations) : 0;
            const maxPhase = phaseDurations.length ? Math.max(...phaseDurations) : 0;
            const avgPhase = phaseDurations.length
                ? phaseDurations.reduce((a, b) => a + b, 0) / phaseDurations.length
                : 0;

            console.log("=== TIME STATISTICS ===");
            console.log(`Total Episode Duration: ${totalDuration.toFixed(2)}s`);
            console.log(`Phase Durations:`);
            console.log(`  Min: ${minPhase.toFixed(2)}s`);
            console.log(`  Max: ${maxPhase.toFixed(2)}s`);
            console.log(`  Avg: ${avgPhase.toFixed(2)}s`);
            console.log("=======================\n");
        }

        if (dryRun) {
            console.log("[Dry Run] No changes made to database.");
            console.log(`Global reasoning: ${result.globalReasoning}`);
        } else {
            console.log(`Global reasoning: ${result.globalReasoning}\n`);
            console.log("Saving results to database...");

            let savedCount = 0;
            for (const panelResult of result.panels) {
                try {
                    const phases = panelResult.plan.phases;
                    const newDuration = phases.length > 0 ? phases[phases.length - 1].endTime : 0;

                    const updateData: any = {
                        shotTimeline: panelResult.formattedTimeline,
                        shotTimelinePlanJson: JSON.stringify(panelResult.plan),
                        shotTimelineUpdatedAt: new Date(),
                    };

                    if (newDuration > 0) {
                        updateData.targetVideoDuration = newDuration;
                    }

                    await prisma.panel.update({
                        where: { id: panelResult.panelId },
                        data: updateData
                    });
                    savedCount++;
                    console.log(`  ✓ Panel ${panelResult.panelOrder}: ${panelResult.plan.phaseCount} phases, Duration: ${newDuration}s`);
                } catch (error) {
                    console.error(`  ✗ Panel ${panelResult.panelOrder}: ${error instanceof Error ? error.message : String(error)}`);
                }
            }

            console.log(`\n✓ Saved ${savedCount}/${result.panels.length} panel timelines`);
        }

        // Save output to file
        const outputDir = path.resolve(process.cwd(), 'output', 'pipeline');
        if (!fs.existsSync(outputDir)) {
            fs.mkdirSync(outputDir, { recursive: true });
        }
        const now = new Date();
        const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
        const timeStr = now.toTimeString().slice(0, 8).replace(/:/g, '');
        const episodeShort = episodeId.length > 8 ? episodeId.slice(0, 8) : episodeId;
        const outputFile = path.join(outputDir, `episode_timeline_${episodeShort}_${dateStr}-${timeStr}.json`);

        fs.writeFileSync(outputFile, JSON.stringify({
            episodeId,
            episodeName: episode.name,
            timestamp: now.toISOString(),
            elapsedTimeMs: elapsedTime,
            dryRun,
            globalReasoning: result.globalReasoning,
            debugPrompt: result.debugPrompt,
            panels: result.panels,
        }, null, 2), 'utf-8');

        console.log(`\n✓ Results saved to: ${outputFile}`);

        if (result.debugPrompt) {
            const promptFile = path.join(outputDir, `episode_timeline_prompt_${episodeShort}_${dateStr}-${timeStr}.txt`);
            fs.writeFileSync(promptFile, result.debugPrompt, 'utf-8');
            console.log(`✓ Debug prompt saved to: ${promptFile}`);
        }

    } catch (error) {
        console.error("ERROR:", error);
        process.exit(1);
    } finally {
        await prisma.$disconnect();
    }
}
