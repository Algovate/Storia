import fs from 'node:fs';
import path from 'node:path';

/**
 * Common options for show commands
 */
export interface ShowCommandOptions {
    json?: boolean;
    output?: string;
    detailed?: boolean;
}

/**
 * Output formatted data (console or file, JSON or human-readable)
 */
export function outputResult(data: any, options: { json?: boolean; output?: string; formatter?: () => void }) {
    const { json = false, output, formatter } = options;

    if (json) {
        const jsonOutput = JSON.stringify(data, null, 2);
        if (output) {
            saveToFile(output, jsonOutput);
            console.log(`Data saved to: ${output}`);
        } else {
            console.log(jsonOutput);
        }
    } else {
        // Use custom formatter for human-readable output
        if (formatter) {
            formatter();
        }

        // Save JSON to file if output is specified
        if (output) {
            saveToFile(output, JSON.stringify(data, null, 2));
            console.log(`\nData saved to: ${output}`);
        }
    }
}

/**
 * Save content to file, creating directories as needed
 */
export function saveToFile(filepath: string, content: string) {
    const outputDir = path.dirname(filepath);
    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
    }
    fs.writeFileSync(filepath, content, 'utf-8');
}

/**
 * Print a header for show commands
 */
export function printHeader(title: string, episodeId: string) {
    console.log(`\x1b[1m=== ${title} [${episodeId}] ===\x1b[0m`);
}

/**
 * Print episode basic info (Simplified)
 */
export function printEpisodeInfo(episodeName: string, itemCount: number, itemType: string, extraInfo?: string) {
    let line = `Episode: \x1b[36m${episodeName}\x1b[0m | Total ${itemType}: \x1b[33m${itemCount}\x1b[0m`;
    if (extraInfo) {
        line += ` | ${extraInfo}`;
    }
    console.log(line + '\n');
}

/**
 * Print a section header
 */
export function printSection(title: string) {
    console.log(`\x1b[1m--- ${title} ---\x1b[0m`);
}

/**
 * Print a legend for icons (Compact)
 */
export function printLegend(items: Record<string, string>) {
    const legend = Object.entries(items)
        .map(([icon, desc]) => `${icon}=${desc}`)
        .join('  ');
    console.log(`\n\x1b[2mLegend: ${legend}\x1b[0m`);
}

/**
 * Print "use --detailed" hint
 */
export function printDetailedHint() {
    console.log('\x1b[2mUse --detailed for full info.\x1b[0m');
}

/**
 * Handle "no data found" scenario
 */
export function handleNoData(itemType: string, suggestion?: string) {
    console.log(`No ${itemType} found for this episode.`);
    if (suggestion) {
        console.log(suggestion);
    }
}
