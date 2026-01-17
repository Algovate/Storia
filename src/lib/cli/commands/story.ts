import fs from 'node:fs';
import path from 'node:path';
import prisma from '@/lib/infra/db';
import { generateStory } from '@/lib/ai/storyGeneration';

export interface StoryCommandOptions {
    prompt: string;
    genre?: string;
    length?: string;
    representationType?: string;
    save?: boolean;
    output?: string;
    json?: boolean;
}

/**
 * Generate a story from a prompt
 */
export async function runStoryCommand(episodeId: string, options: StoryCommandOptions) {
    const {
        prompt,
        genre,
        length,
        representationType,
        save = true,
        output,
        json = false
    } = options;

    if (!prompt || prompt.trim().length === 0) {
        console.error('ERROR: Story prompt is required');
        console.error('Usage: storia story <episodeId> --prompt="your story idea"');
        process.exit(1);
    }

    console.log("=== GENERATE STORY ===");
    console.log(`Episode: ${episodeId}`);
    console.log(`Prompt: ${prompt}`);
    if (genre) console.log(`Genre: ${genre}`);
    if (length) console.log(`Length: ${length}`);
    if (representationType) console.log(`Representation: ${representationType}`);
    console.log();

    try {
        // Verify episode exists
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            select: {
                id: true,
                name: true,
                story: {
                    select: { id: true }
                }
            }
        });

        if (!episode) {
            console.error(`ERROR: Episode not found (ID: ${episodeId})`);
            process.exit(1);
        }

        console.log('Generating story...\n');

        // Generate the story
        const storyText = await generateStory(prompt, {
            genre,
            length,
            representationType
        });

        if (!storyText || storyText.trim().length === 0) {
            console.error('ERROR: Failed to generate story - empty response');
            process.exit(1);
        }

        // Prepare output data
        const outputData = {
            episodeId,
            episodeName: episode.name,
            prompt,
            genre: genre || null,
            length: length || null,
            representationType: representationType || null,
            storyText,
            wordCount: storyText.length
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
                console.log(`Story saved to: ${output}`);
            } else {
                console.log(jsonOutput);
            }
        } else {
            // Human-readable format
            console.log('=== GENERATED STORY ===');
            console.log(`Episode: ${episode.name}`);
            console.log(`Word Count: ${storyText.length} characters\n`);
            console.log(storyText);
            console.log('\n' + '='.repeat(60));

            // Save to file if output is specified
            if (output) {
                const outputDir = path.dirname(output);
                if (!fs.existsSync(outputDir)) {
                    fs.mkdirSync(outputDir, { recursive: true });
                }
                fs.writeFileSync(output, storyText, 'utf-8');
                console.log(`\n✓ Story saved to: ${output}`);
            }
        }

        // Save to database if requested
        if (save) {
            console.log('\nSaving story to episode...');

            if (episode.story) {
                // Update existing story
                await prisma.story.update({
                    where: { id: episode.story.id },
                    data: { rawText: storyText }
                });
            } else {
                // Create new story
                await prisma.story.create({
                    data: {
                        episodeId,
                        rawText: storyText
                    }
                });
            }

            console.log('✓ Story saved to database');
            console.log('\nNext steps:');
            console.log(`  1. Run: storia parse ${episodeId} --wait`);
            console.log(`  2. View panels: storia show panels ${episodeId}`);
        } else {
            console.log('\n(Story not saved to database - use without --no-save to save)');
        }

    } catch (error) {
        console.error("ERROR:", error instanceof Error ? error.message : String(error));
        process.exit(1);
    } finally {
        await prisma.$disconnect();
    }
}
