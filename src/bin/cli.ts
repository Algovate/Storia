import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Setup environment and CWD
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Move to project root (from src/bin/ to project root)
const rootDir = path.join(__dirname, '../..');
process.chdir(rootDir);
console.log(`Changed CWD to project root: ${rootDir}`);

// Load .env manually
const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envPath)) {
    const envConfig = fs.readFileSync(envPath, 'utf-8');
    envConfig.split('\n').forEach(line => {
        const match = line.match(/^([^=]+)=(.*)$/);
        if (match) {
            const key = match[1].trim();
            const value = match[2].trim().replace(/^['"](.*)['"]$/, '$1'); // Remove quotes if present
            if (key && !key.startsWith('#') && !process.env[key]) {
                process.env[key] = value;
            }
        }
    });
    console.log('.env loaded');
}

/**
 * Parse Python-style array index syntax
 * Supports:
 * - Single index: "0", "5"
 * - Slice: "0:5", ":3", "2:", ":"
 * - Comma-separated: "0,2,4"
 * - Combined: "0,2:5,7"
 * 
 * @param indexStr Index string in Python array syntax
 * @param maxLength Maximum length of the array (for slice resolution)
 * @returns Array of valid indices (0-based)
 */
function parseIndexExpression(indexStr: string, maxLength: number): number[] {
    const indices = new Set<number>();
    
    // Split by comma to handle multiple expressions
    const parts = indexStr.split(',').map(p => p.trim());
    
    for (const part of parts) {
        if (part.includes(':')) {
            // Slice syntax: start:end, :end, start:, :
            const [startStr, endStr] = part.split(':').map(s => s.trim());
            const start = startStr === '' ? 0 : parseInt(startStr, 10);
            const end = endStr === '' ? maxLength : parseInt(endStr, 10);
            
            if (Number.isNaN(start) || Number.isNaN(end) || start < 0 || end < 0) {
                throw new Error(`Invalid slice syntax: ${part}`);
            }
            
            // Python slice: start is inclusive, end is exclusive
            for (let i = start; i < end && i < maxLength; i++) {
                indices.add(i);
            }
        } else {
            // Single index
            const index = parseInt(part, 10);
            if (Number.isNaN(index) || index < 0) {
                throw new Error(`Invalid index: ${part}`);
            }
            if (index < maxLength) {
                indices.add(index);
            }
        }
    }
    
    return Array.from(indices).sort((a, b) => a - b);
}

async function main() {
    // Import proxy setup first
    const { setupSystemProxy, setupGlobalAgent } = await import('@/lib/cli/proxy');
    setupSystemProxy();
    await setupGlobalAgent();

    // Now import commands
    const { runTimelineCommand } = await import('@/lib/cli/commands/timeline');
    const { runExportCommand } = await import('@/lib/cli/commands/export');
    const { runPanelCommand } = await import('@/lib/cli/commands/panel');

    // Parse command line arguments
    const subcommand = process.argv[2];
    const episodeId = process.argv[3];
    const panelIndexArg = process.argv[4];

    // Helper to print usage
    function printUsage() {
        console.log(`
Usage:
  storia <command> <episodeId> [index] [options]

Commands:
  timeline <episodeId>           Generate shot timelines for all panels in the episode
  export <episodeId>             Export all shot timelines to JSON
  panel <episodeId> <index>      Generate content for panel(s) (Step 0-3)
  image <episodeId> <index>      Generate panel image(s) only (Step 0)
  grid <episodeId> <index>       Generate grid image(s) only (Step 2)
  video <episodeId> <index>      Generate video clip(s) only (Step 3)

Index format (Python array syntax):
  Single:           0, 5
  Slice:            0:5, :3, 2:, :
  Multiple:         0,2,4 or 0,2:5,7

Options:
  --step=<step>           Panel command step: 0|image, 1|timeline, 2|grid, 3|video, or all (default)
  --model=<model>         Use model for all steps (fallback if step-specific not set)
  --image-model=<model>   Model for image generation (Step 0)
  --timeline-model=<model> Model for timeline planning (Step 1)
  --grid-model=<model>    Model for grid generation (Step 2)
  --video-model=<model>   Model for video generation (Step 3)
  --dry-run               Simulate execution without calling AI or saving to DB
  --force                 Force regeneration even if data exists

Examples:
  storia timeline ep123456
  storia panel ep123456 0
  storia image ep123456 :3
  storia video ep123456 0,2,4
        `);
    }

    if (!subcommand || subcommand === 'help' || subcommand === '-h' || subcommand === '--help') {
        printUsage();
        process.exit(subcommand === 'help' || subcommand === '-h' || subcommand === '--help' ? 0 : 1);
    }

    // Known commands
    const knownCommands = ['timeline', 'export', 'episode-timeline', 'panel', 'image', 'grid', 'video'];
    
    if (!knownCommands.includes(subcommand)) {
        console.error(`ERROR: Unknown command "${subcommand}"\n`);
        printUsage();
        process.exit(1);
    }

    if (!episodeId) {
        console.error(`ERROR: Missing episodeId. Usage: storia ${subcommand} <episodeId>`);
        console.error(`Example: storia ${subcommand} ep123456\n`);
        printUsage();
        process.exit(1);
    }

    // Helper to extract model argument value
    const getModelArg = (prefix: string): string | undefined => {
        const arg = process.argv.find(arg => arg.startsWith(prefix));
        return arg?.split('=')[1];
    };

    // Parse model args - semantic names only, with --model as fallback
    const genericModelArg = getModelArg('--model=');
    const models = {
        image: getModelArg('--image-model=') ?? genericModelArg,
        timeline: getModelArg('--timeline-model=') ?? genericModelArg,
        grid: getModelArg('--grid-model=') ?? genericModelArg,
        video: getModelArg('--video-model=') ?? genericModelArg,
    };

    const dryRun = process.argv.includes('--dry-run') || process.argv.includes('true');
    const forceRegenerate = process.argv.includes('--force') || process.argv.includes('--regenerate');
    const stepArg = process.argv.find(arg => arg.startsWith('--step='))?.split('=')[1];

    // Dispatch
    if (subcommand === 'timeline' || subcommand === 'episode-timeline') {
        await runTimelineCommand(episodeId, { dryRun, model: models.timeline });
    } else if (subcommand === 'export') {
        await runExportCommand(episodeId);
    } else {
        // Handle panel/image/grid/video commands
        const isPanelCmd = subcommand === 'panel';
        const isImageCmd = subcommand === 'image';
        const isGridCmd = subcommand === 'grid';
        const isVideoCmd = subcommand === 'video';

        if (isPanelCmd || isImageCmd || isGridCmd || isVideoCmd) {
            if (!panelIndexArg) {
                console.error(`ERROR: Panel index required for command "${subcommand}"`);
                console.error(`Usage: storia ${subcommand} <episodeId> <index>`);
                console.error(`Example: storia ${subcommand} ${episodeId} 0\n`);
                printUsage();
                process.exit(1);
            }

            const actualIndexStr = panelIndexArg;

            // Get panel count from database to resolve slices
            const prisma = (await import('@/lib/infra/db')).default;
            const panelCount = await prisma.panel.count({
                where: { episodeId }
            });

            if (panelCount === 0) {
                console.error(`ERROR: No panels found for episode ${episodeId}`);
                process.exit(1);
            }

            // Parse index expression
            let panelIndices: number[];
            try {
                panelIndices = parseIndexExpression(actualIndexStr, panelCount);
            } catch (error) {
                const message = error instanceof Error ? error.message : String(error);
                console.error(`ERROR: Invalid index expression "${actualIndexStr}": ${message}`);
                console.error(`Available panels: 0-${panelCount - 1}`);
                process.exit(1);
            }

            if (panelIndices.length === 0) {
                console.error(`ERROR: No valid panel indices found in "${actualIndexStr}"`);
                console.error(`Available panels: 0-${panelCount - 1}`);
                process.exit(1);
            }

            console.log(`Processing ${panelIndices.length} panel(s): ${panelIndices.join(', ')}`);

            const steps = {
                image: false,
                timeline: false,
                grid: false,
                video: false,
            };

            if (isImageCmd) steps.image = true;
            else if (isGridCmd) steps.grid = true;
            else if (isVideoCmd) steps.video = true;
            else {
                // Panel command
                const s = stepArg === 'all' || !stepArg ? 'all' : stepArg;
                if (s === 'image' || s === '0') steps.image = true;
                else if (s === 'timeline' || s === '1') steps.timeline = true;
                else if (s === 'grid' || s === '2') steps.grid = true;
                else if (s === 'video' || s === '3') steps.video = true;
                else {
                    steps.image = true;
                    steps.timeline = true;
                    steps.grid = true;
                    steps.video = true;
                }
            }

            // Auto-include dependencies with --force logic
            if (forceRegenerate) {
                if (steps.grid && !steps.timeline) steps.timeline = true;
                if (steps.video && !steps.timeline) steps.timeline = true;
                if (steps.video && !steps.grid) steps.grid = true;
            }

            // Process each panel
            let successCount = 0;
            let failedIndices: number[] = [];

            for (let i = 0; i < panelIndices.length; i++) {
                const panelIndex = panelIndices[i];
                if (i > 0) {
                    console.log(`\n${'='.repeat(60)}`);
                    console.log(`Processing panel ${i + 1}/${panelIndices.length}`);
                    console.log('='.repeat(60));
                }
                
                try {
                    await runPanelCommand(episodeId, {
                        panelIndex,
                        steps,
                        forceRegenerate,
                        dryRun,
                        models
                    });
                    successCount++;
                } catch (error) {
                    const message = error instanceof Error ? error.message : String(error);
                    console.error(`\n✗ Failed to process panel ${panelIndex}: ${message}`);
                    failedIndices.push(panelIndex);
                    // Continue with next panel
                }
            }

            console.log(`\n${'='.repeat(60)}`);
            if (failedIndices.length === 0) {
                console.log(`✓ Successfully completed processing ${successCount} panel(s)`);
            } else {
                console.log(`⚠ Completed: ${successCount} succeeded, ${failedIndices.length} failed`);
                console.log(`Failed panels: ${failedIndices.join(', ')}`);
                process.exit(1);
            }
        } else {
            console.error(`Unknown command: ${subcommand}`);
            printUsage();
            process.exit(1);
        }
    }
}

main().catch(console.error);
