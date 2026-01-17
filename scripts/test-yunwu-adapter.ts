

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

import { createYunwuAdapter } from '../src/lib/video/adapters/yunwu/index';
import { VideoShotSpec } from '../src/types/shotSpec';

async function main() {
    console.log("Testing Yunwu Sora 2 Adapter...");

    const adapter = createYunwuAdapter();
    console.log(`Adapter created: ${adapter.name}`);

    // Check capabilities
    const caps = adapter.getCapabilities();
    console.log("Capabilities:", caps);

    // Mock ShotSpec
    const spec: VideoShotSpec = {
        id: "test-task-1",
        panelId: "test-panel",
        type: "video",
        inputs: {
            startImage: "https://example.com/test.jpg",
            positivePrompt: "A beautiful sunset over the mountains",
            negativePrompt: "text, blurred, watermark",
        },
        parameters: {
            model: "yunwu-sora-2",
            duration: 5,
            aspectRatio: "16:9",
        },
        status: "pending",
    };

    if (!process.env.YUNWU_API_KEY) {
        console.error("ERROR: YUNWU_API_KEY not set.");
        process.exit(1);
    }

    console.log("Submitting generation request...");
    const result = await adapter.generate(spec);
    console.log("Generation result:", result);

    if (result.success && result.taskId) {
        console.log("Checking status for taskId:", result.taskId);
        const status = await adapter.checkStatus!(result.taskId);
        console.log("Status result:", status);
    }
}

main().catch(console.error);
