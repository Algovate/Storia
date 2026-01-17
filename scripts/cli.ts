import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Setup environment and CWD
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 1. Move to project root if running from scripts/
if (__dirname.endsWith('scripts')) {
    const rootDir = path.join(__dirname, '..');
    process.chdir(rootDir);
    console.log(`Changed CWD to project root: ${rootDir}`);
}

// 2. Load .env manually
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

// 3. Setup proxy
// We implement this locally or import it, but we need to do it before other imports
// Since we want to use the new module, we'll dynamic import it too, or just implement strictly necessary parts here?
// Better to dyanmic import the proxy setup first.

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
    const arg1 = process.argv[2];
    const arg2 = process.argv[3];

    // Helper to print usage
    function printUsage() {
        console.log(`
Usage:
  npx tsx scripts/cli.ts <episodeId> <command> [options]

Commands:
  timeline          Generate shot timelines for all panels in the episode
  export            Export all shot timelines to JSON
  panel <index>     Generate content for a single panel (Step 0-3)
  image <index>     Generate panel image only (Step 0)
  grid <index>      Generate grid image only (Step 2)
  video <index>     Generate video clip only (Step 3)

Options:
  --step=<step>     For 'panel' command: 0|image, 1|timeline, 2|grid, 3|video, or all (default)
  --model=<model>   Use specific model for all steps
  --model0=<model>  Use specific model for Step 0 (Image)
  --model1=<model>  Use specific model for Step 1 (Timeline)
  --model2=<model>  Use specific model for Step 2 (Grid)
  --model3=<model>  Use specific model for Step 3 (Video)
  --dry-run         Simulate execution without calling AI or saving to DB
  --force           Force regeneration even if data exists
        `);
    }

    if (!arg1 || arg1 === 'help' || arg1 === '-h' || arg1 === '--help') {
        printUsage();
        process.exit(0);
    }

    const episodeId = arg1;
    const subcommand = arg2;
    const panelIndexArg = process.argv[4];
    const genericModelArg = process.argv.find(arg => arg.startsWith('--model='))?.split('=')[1];

    // Parse model args
    const models = {
        image: process.argv.find(arg => arg.startsWith('--model0=') || arg.startsWith('--image-model='))?.split('=')[1] ?? genericModelArg,
        timeline: process.argv.find(arg => arg.startsWith('--model1=') || arg.startsWith('--timeline-model='))?.split('=')[1] ?? genericModelArg,
        grid: process.argv.find(arg => arg.startsWith('--model2=') || arg.startsWith('--grid-model='))?.split('=')[1] ?? genericModelArg,
        video: process.argv.find(arg => arg.startsWith('--model3=') || arg.startsWith('--video-model='))?.split('=')[1] ?? genericModelArg,
    };

    const dryRun = process.argv.includes('--dry-run') || process.argv.includes('true');
    const forceRegenerate = process.argv.includes('--force') || process.argv.includes('--regenerate');
    const stepArg = process.argv.find(arg => arg.startsWith('--step='))?.split('=')[1];

    if (!episodeId || !subcommand) {
        printUsage();
        process.exit(1);
    }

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
        const isImplicitCmd = !isNaN(parseInt(subcommand, 10));

        if (isPanelCmd || isImageCmd || isGridCmd || isVideoCmd || isImplicitCmd) {
            const actualPanelIndex = isImplicitCmd ? subcommand : panelIndexArg;
            const panelIndex = parseInt(actualPanelIndex, 10);

            if (isNaN(panelIndex) || panelIndex < 0) {
                console.error(`ERROR: Invalid panel index: ${actualPanelIndex}`);
                process.exit(1);
            }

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

            await runPanelCommand(episodeId, {
                panelIndex,
                steps,
                forceRegenerate,
                dryRun,
                models
            });
        } else {
            console.error(`Unknown command: ${subcommand}`);
            printUsage();
            process.exit(1);
        }
    }
}

main().catch(console.error);
