/**
 * Test Script for MiniMax TTS
 * 
 * Tests MiniMax TTS integration by generating speech from sample text
 * Usage: npx tsx scripts/test-minimax-tts.ts
 */

import "dotenv/config";
import { MinimaxAdapter } from "../src/lib/adapters/tts/minimaxAdapter";
import * as fs from "fs";
import * as path from "path";

async function testMinimaxTTS() {
    console.log("=== MiniMax TTS Integration Test ===\n");

    // Check API key
    if (!process.env.MINIMAX_API_KEY) {
        console.error("❌ Error: MINIMAX_API_KEY environment variable not set");
        console.log("\nUsage: MINIMAX_API_KEY=your_key npx ts-node scripts/test-minimax-tts.ts");
        process.exit(1);
    }

    try {
        // Create adapter
        console.log("1. Creating MiniMax adapter...");
        const adapter = new MinimaxAdapter();
        console.log("✓ Adapter created\n");

        // Get available voices
        console.log("2. Getting available voices...");
        const voices = adapter.getAvailableVoices();
        console.log(`✓ Found ${voices.length} voices:`);
        voices.slice(0, 5).forEach(v => console.log(`  - ${v.name} (${v.id})`));
        console.log(`  ... and ${voices.length - 5} more\n`);

        // Test speech generation
        console.log("3. Generating test speech...");
        const testText = "你好，这是MiniMax语音合成测试。Hello, this is a MiniMax TTS test.";
        console.log(`Text: "${testText}"\n`);

        const startTime = Date.now();
        const result = await adapter.generateSpeech({
            text: testText,
            voiceId: "Chinese (Mandarin)_Lyrical_Voice",
            speed: 1.0,
            volume: 1.0,
        });
        const duration = Date.now() - startTime;

        console.log(`✓ Speech generated successfully!`);
        console.log(`  Duration: ${duration}ms`);
        console.log(`  Audio size: ${result.audioData.length} bytes`);
        console.log(`  Format: ${result.format}\n`);

        // Save to file
        const outputPath = path.join("/tmp", "minimax-test.mp3");
        fs.writeFileSync(outputPath, result.audioData);
        console.log(`4. Audio saved to: ${outputPath}`);
        console.log("   You can play it with: open /tmp/minimax-test.mp3\n");

        console.log("=== Test Completed Successfully ===");
    } catch (error) {
        console.error("\n❌ Test failed:");
        console.error(error);
        process.exit(1);
    }
}

testMinimaxTTS();
