
import { ComfyUIProvider } from '../../src/lib/ai/providers/comfyui';
import * as fs from 'fs';
import * as path from 'path';

async function main() {
    console.log("Initializing ComfyUI Provider...");
    const provider = new ComfyUIProvider("107.222.215.224:19978");

    console.log("Testing Generate Video (Wan 14B) with 16:9 Resolution...");
    const prompt = "A cinematic drone shot of a futuristic city with neon lights";

    // Create dummy image
    const inputImagePath = path.join(__dirname, '../../scripts/fixtures/test-image.png');
    if (!fs.existsSync(inputImagePath)) {
        const dummyBuffer = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
        const fixtureDir = path.dirname(inputImagePath);
        if (!fs.existsSync(fixtureDir)) fs.mkdirSync(fixtureDir, { recursive: true });
        fs.writeFileSync(inputImagePath, dummyBuffer);
    }
    const imageBase64 = fs.readFileSync(inputImagePath, 'base64');
    const dataUri = `data:image/png;base64,${imageBase64}`;

    try {
        const result = await provider.generateVideo({
            prompt: prompt,
            modelOverride: "wan-video-14b",
            startFrame: dataUri,
            aspectRatio: "16:9" // Expecting 1280x720
        });

        if (result.videoData) {
            console.log("Success! Video data received.");
            const buffer = Buffer.from(result.videoData, 'base64');
            const outFile = path.join(__dirname, '../../output', `comfyui_resolution_test_16_9.mp4`);
            fs.writeFileSync(outFile, buffer);
            console.log(`Saved video to: ${outFile}`);
        } else {
            console.error("Failed! No video data returned.");
        }

    } catch (e: any) {
        console.error("Verification failed:", e.message);
    }
}

main();
