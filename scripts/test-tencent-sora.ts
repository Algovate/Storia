
import dotenv from "dotenv";
import { TencentProvider } from "../src/lib/ai/providers/tencent/index";
import { VideoGenerationInput } from "../src/lib/ai/providers/types";

// Load environment variables
dotenv.config();

// Config for the test
const TEST_CONFIG = {
    // Override to test Sora 2.0 specifically
    MODEL_ID: "OS",
    PROMPT: "A cinematic shot of a futuristic city with flying cars, neon lights, rain on the streets, cyberpunk style, high resolution, 8k",
    ASPECT_RATIO: "16:9",
    DURATION: 10,
};

async function main() {
    console.log("=== Testing Tencent Sora 2.0 Video Generation ===");

    // Check credentials
    if (!process.env.TENCENT_APP_ID || !process.env.TENCENT_SECRET_ID || !process.env.TENCENT_SECRET_KEY) {
        console.error("Error: Missing Tencent credentials in .env");
        process.exit(1);
    }

    const provider = new TencentProvider();

    console.log(`Provider initialized: ${provider.id}`);
    console.log(`Testing Model: ${TEST_CONFIG.MODEL_ID}`);

    const input: VideoGenerationInput = {
        prompt: TEST_CONFIG.PROMPT,
        aspectRatio: TEST_CONFIG.ASPECT_RATIO as any,
        duration: TEST_CONFIG.DURATION,
        modelOverride: TEST_CONFIG.MODEL_ID,
    };

    try {
        console.log("\nSending generation request...");
        const startTime = Date.now();

        const result = await provider.generateVideo(input);

        const duration = ((Date.now() - startTime) / 1000).toFixed(2);
        console.log(`\nGeneration completed in ${duration}s`);
        console.log("Result:", JSON.stringify(result, null, 2));

        if (result.videoData) {
            console.log("\nSUCCESS: Video URL received and valid format.");
        } else {
            console.error("\nFAILURE: No video URL in result.");
        }

    } catch (error) {
        console.error("\nTest Failed with Error:");
        console.error(error);
    }
}

main().catch(console.error);
