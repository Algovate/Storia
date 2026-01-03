
import dotenv from "dotenv";
dotenv.config();

process.env.LLM_API_KEY = process.env.LLM_API_KEY || "AIzaSyD0vHv5SIFBDoA95CouSvN4SjfSiLXZBRw";

async function benchmark() {
    // Dynamic import to ensure env is set before module load
    const { generateSceneImage } = await import("./src/lib/gemini");

    console.log("Starting benchmark...");
    const start = Date.now();
    try {
        const result = await generateSceneImage(
            "A futuristic city skyline at sunset",
            "Futuristic City",
            "Epic",
            { representationType: "comic", stylePreset: "action" }
        );
        const duration = Date.now() - start;
        console.log(`Generation took ${duration}ms`);
    } catch (e) {
        console.error("Benchmark failed:", e);
    }
}
benchmark();
