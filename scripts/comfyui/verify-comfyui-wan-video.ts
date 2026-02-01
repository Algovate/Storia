
import { ComfyUIProvider } from '../../src/lib/ai/providers/comfyui';
import * as fs from 'fs';
import * as path from 'path';

async function main() {
    console.log("Initializing ComfyUI Provider...");
    const provider = new ComfyUIProvider("107.222.215.224:19978");

    console.log("Testing Generate Video (Wan 14B)...");
    const prompt = "A cat flying in space, 4k, high quality";

    // Create a dummy image for testing if not exists
    const inputImagePath = path.join(__dirname, '../../scripts/fixtures/test-image.png');
    if (!fs.existsSync(inputImagePath)) {
        console.log("Creating dummy test image...");
        // 1x1 pixel transparent png
        const dummyBuffer = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64');
        const fixtureDir = path.dirname(inputImagePath);
        if (!fs.existsSync(fixtureDir)) fs.mkdirSync(fixtureDir, { recursive: true });
        fs.writeFileSync(inputImagePath, dummyBuffer);
    }

    const imageBase64 = fs.readFileSync(inputImagePath, 'base64');
    const dataUri = `data:image/png;base64,${imageBase64}`;

    // Create a second dummy image for end frame (different color)
    const endImagePath = path.join(__dirname, '../../scripts/fixtures/test-image-end.png');
    if (!fs.existsSync(endImagePath)) {
        // 1x1 pixel red png
        const redBuffer = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
        fs.writeFileSync(endImagePath, redBuffer);
    }
    const endImageBase64 = fs.readFileSync(endImagePath, 'base64');
    const endDataUri = `data:image/png;base64,${endImageBase64}`;

    try {
        const result = await provider.generateVideo({
            prompt: prompt,
            modelOverride: "wan-video-14b",
            startFrame: dataUri,
            endFrame: endDataUri
        });

        if (result.videoData) {
            console.log("Success! Video data received.");
            const buffer = Buffer.from(result.videoData, 'base64');
            const ext = result.mimeType?.includes('gif') ? 'gif' : 'mp4';
            const outFile = path.join(__dirname, '../../output', `comfyui_video_test_${Date.now()}.${ext}`);
            const outputDir = path.dirname(outFile);
            if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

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
