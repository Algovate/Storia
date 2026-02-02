import fs from 'node:fs';
import path from 'node:path';
import { analyzeCharacters, analyzeLocations, analyzeItems } from '@/lib/ai/story/resourceExtraction';
import { outputResult, printSection } from '@/lib/cli/utils/output';

export interface ExtractOptions {
    json?: boolean;
    output?: string;
    type?: 'characters' | 'locations' | 'items' | 'all';
}

/**
 * Extract resources from a script file or text
 */
export async function runExtractCommand(input: string, options: ExtractOptions = {}) {
    const { json = false, output, type = 'characters' } = options;

    let storyText = '';

    // Check if input is a file path
    if (fs.existsSync(input)) {
        storyText = fs.readFileSync(input, 'utf-8');
    } else {
        storyText = input;
    }

    if (!storyText || storyText.trim().length < 10) {
        console.error('ERROR: Input text must be at least 10 characters long.');
        process.exit(1);
    }

    if (!json) {
        console.log(`Extracting ${type} from ${fs.existsSync(input) ? `file: ${path.basename(input)}` : 'input text'}...`);
    }

    try {
        const result: any = {};

        if (type === 'characters' || type === 'all') {
            const characters = await analyzeCharacters(storyText);
            result.characters = characters;
            result.totalCharacters = characters.length;
        }

        if (type === 'locations' || type === 'all') {
            const locations = await analyzeLocations(storyText);
            result.locations = locations;
            result.totalLocations = locations.length;
        }

        if (type === 'items' || type === 'all') {
            const items = await analyzeItems(storyText);
            result.items = items;
            result.totalItems = items.length;
        }

        // Output
        outputResult(result, {
            json,
            output,
            formatter: () => {
                if (result.characters) {
                    printSection('CHARACTERS');
                    for (const char of result.characters) {
                        const extraInfo = [char.gender, char.ageRange].filter(Boolean).join('/');
                        console.log(`- \x1b[1m${char.name}\x1b[0m  ${extraInfo}`);
                        const appearance = char.appearance || '';
                        const brief = appearance.substring(0, 100).replace(/\n/g, ' ');
                        if (brief) console.log(`    \x1b[2m${brief}${appearance.length > 100 ? '...' : ''}\x1b[0m`);
                    }
                    if (result.characters.length === 0) console.log('No characters detected.');
                }

                if (result.locations) {
                    console.log('');
                    printSection('LOCATIONS');
                    for (const loc of result.locations) {
                        console.log(`- \x1b[1m${loc.name}\x1b[0m`);
                        const setting = loc.setting || '';
                        const brief = setting.substring(0, 100).replace(/\n/g, ' ');
                        if (brief) console.log(`    \x1b[2m${brief}${setting.length > 100 ? '...' : ''}\x1b[0m`);
                    }
                    if (result.locations.length === 0) console.log('No locations detected.');
                }

                if (result.items) {
                    console.log('');
                    printSection('ITEMS');
                    for (const item of result.items) {
                        console.log(`- \x1b[1m${item.name}\x1b[0m (${item.type})`);
                        const appearance = item.appearance || '';
                        const brief = appearance.substring(0, 100).replace(/\n/g, ' ');
                        if (brief) console.log(`    \x1b[2m${brief}${appearance.length > 100 ? '...' : ''}\x1b[0m`);
                    }
                    if (result.items.length === 0) console.log('No items detected.');
                }
            }
        });

    } catch (error) {
        console.error("ERROR:", error instanceof Error ? error.message : String(error));
        process.exit(1);
    }
}

// Keep backward compatibility
export const runExtractCharactersCommand = (input: string, options: any) =>
    runExtractCommand(input, { ...options, type: 'characters' });
