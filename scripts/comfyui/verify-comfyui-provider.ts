
import { ComfyUIProvider } from '../../src/lib/ai/providers/comfyui';
import * as fs from 'fs';
import * as path from 'path';

async function main() {
    console.log("Initializing ComfyUI Provider...");
    const provider = new ComfyUIProvider("107.222.215.224:19978");

    console.log("Testing Generate Image...");
    const prompt = "A futuristic city with flying cars, cyberpunk style, neon lights";

    try {
        const result = await provider.generateImage({
            prompt: prompt,
            modelOverride: "qwen-image-2512",
            aspectRatio: "16:9"
        });

        if (result.imageData) {
            console.log("Success! Image data received.");
            const buffer = Buffer.from(result.imageData, 'base64');
            const outFile = path.join(__dirname, '../../output', `comfyui_provider_test_${Date.now()}.png`);
            fs.writeFileSync(outFile, buffer);
            console.log(`Saved image to: ${outFile}`);
        } else {
            console.error("Failed! No image data returned.");
        }

    } catch (e: any) {
        console.error("Verification failed:", e.message);
        if (e.response && e.response.data) {
            console.error("Error details:", JSON.stringify(e.response.data, null, 2));
        }
    }
}

main();
