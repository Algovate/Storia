
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Readable } from 'stream';
import { finished } from 'stream/promises';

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

import { createYunwuAdapter } from '../src/lib/videoAdapters/yunwu/index';
import type { VideoShotSpec } from '../src/types/shotSpec';

async function main() {
    console.log("Testing Yunwu Sora 2 OpenAI Adapter with Shot Timeline...");

    if (!process.env.YUNWU_API_KEY) {
        console.error("ERROR: YUNWU_API_KEY not set.");
        process.exit(1);
    }

    const adapter = createYunwuAdapter();
    console.log(`Adapter created: ${adapter.name}`);

    // 2. Prepare Inputs
    // User provided local file in fixtures: shot_timeline_grid_1080p.jpg
    const localImagePath = path.join(__dirname, 'fixtures/sora_timeline/shot_timeline_grid_1080p.jpg');
    let gridImageInput = "";

    if (fs.existsSync(localImagePath)) {
        console.log(`Reading local image: ${localImagePath}`);
        const imageBuffer = fs.readFileSync(localImagePath);
        const base64Image = imageBuffer.toString('base64');
        // The file extension is .png but `file` command confirms it is JPEG
        gridImageInput = `data:image/jpeg;base64,${base64Image}`;
        console.log("Converted local image to Data URI.");
    } else {
        console.error(`Local image not found at ${localImagePath}`);
        process.exit(1);
    }

    // 1. Read Full Prompt from external file
    const promptPath = path.resolve(__dirname, 'fixtures/sora_timeline/panel_2_sora_prompt.txt');
    let soraTemplatePrompt = "";
    if (fs.existsSync(promptPath)) {
        console.log(`Reading full prompt from ${promptPath}`);
        soraTemplatePrompt = fs.readFileSync(promptPath, 'utf-8').trim();
    } else {
        console.error("Prompt file not found at " + promptPath);
        process.exit(1);
    }

    console.log("\n--- Full Prompt ---\n");
    console.log(soraTemplatePrompt.substring(0, 200) + "...");
    console.log("\n-------------------\n");

    const spec: VideoShotSpec = {
        id: 'test_task_1',
        panelId: 'test_panel_1',
        type: 'video',
        status: 'pending',
        inputs: {
            positivePrompt: soraTemplatePrompt,
            characterReferenceUrl: gridImageInput, // Pass as Reference Image
            startImage: "", // Empty so adapter uses characterReferenceUrl path
        },
        parameters: {
            duration: 12,
            aspectRatio: '16:9',
            model: 'yunwu-sora-2-openai', // Maps to sora-2-all
        }
    };

    let result;
    try {
        result = await adapter.generate(spec);
        console.log("Generation result:", result);

        if (!result.success || !result.taskId) {
            throw new Error(`Generation failed: ${result.error}`);
        }

    } catch (e) {
        console.error("Adapter submission failed:", e);
        process.exit(1);
    }

    // 3. Poll for Status
    if (result.success && result.taskId) {
        console.log("Waiting for completion...");
        let attempts = 0;
        const maxAttempts = 600; // 600 * 5s = 50 mins max

        while (attempts < maxAttempts) {
            attempts++;
            // Race the status check too
            const statusCheck = adapter.checkStatus!(result.taskId);
            const status = await Promise.race([
                statusCheck,
                new Promise<any>((_, r) => setTimeout(() => r(new Error("Status check timed out")), 10000))
            ]);

            console.log(`[${attempts}/${maxAttempts}] Status: ${status.status} (Progress: ${status.progress}%)`);

            if (status.status === 'completed' || status.status === 'success') {
                console.log("\nSUCCESS! Video URL:", status.assetUrl);

                if (status.assetUrl) {
                    await downloadVideo(status.assetUrl, 'output_panel_2.mp4');
                }
                break;
            } else if (status.status === 'failed') {
                console.error("\nFAILED! Error:", status.error);
                break;
            }

            await new Promise(resolve => setTimeout(resolve, 5000));
        }
    }

}

async function downloadVideo(url: string, filename: string) {
    console.log(`Downloading video to ${filename}...`);
    try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Unexpected response ${response.statusText}`);
        if (!response.body) throw new Error("No response body");

        const destination = path.resolve(process.cwd(), filename);
        const fileStream = fs.createWriteStream(destination, { flags: 'w' });

        // @ts-ignore
        await finished(Readable.fromWeb(response.body).pipe(fileStream));

        console.log(`Download complete: ${destination}`);
    } catch (error) {
        console.error("Download failed:", error);
    }
}

main().catch(console.error);
