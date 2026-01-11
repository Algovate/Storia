#!/usr/bin/env tsx

/**
 * Test script for Qwen3 TTS Flash model
 * 
 * Usage:
 *   npx tsx scripts/test-qwen3-tts-real.ts
 */

import "dotenv/config";
import { AlibabaProvider } from "../src/lib/ai/providers/alibaba";
import * as fs from "fs";
import * as path from "path";

async function testQwen3TTS() {
    console.log("🎙️  Testing Qwen3 TTS Flash Model\n");
    console.log("=".repeat(60));

    const provider = new AlibabaProvider();

    // Test 1: Basic TTS synthesis
    console.log("\n🎵 Test 1: Basic Speech Synthesis");
    console.log("-".repeat(60));

    try {
        const result = await provider.synthesizeSpeech({
            model: "qwen3-tts-flash",
            text: "你好！我是通义千问语音合成模型。我可以将文字转换为自然流畅的语音。",
            format: "mp3",
        });

        const outputDir = path.join(process.cwd(), "test-output");
        if (!fs.existsSync(outputDir)) {
            fs.mkdirSync(outputDir, { recursive: true });
        }

        const outputPath = path.join(outputDir, "qwen3-tts-test.mp3");
        fs.writeFileSync(outputPath, result.audio);

        console.log("✅ Success!");
        console.log(`📁 Audio saved to: ${outputPath}`);
        console.log(`📊 Format: ${result.format}`);
        console.log(`📊 Size: ${(result.audio.length / 1024).toFixed(2)} KB`);
    } catch (error: any) {
        console.error("❌ Error:", error.message);
    }

    // Test 2: TTS with custom parameters
    console.log("\n\n🎵 Test 2: Speech with Custom Parameters");
    console.log("-".repeat(60));

    try {
        const result = await provider.synthesizeSpeech({
            model: "qwen3-tts-flash",
            text: "这是一个测试，我使用了自定义的语速和音高参数。",
            format: "mp3",
            speed: 1.2,  // 加快语速
            pitch: 1.1,  // 提高音高
            volume: 1.0,
        });

        const outputPath = path.join(process.cwd(), "test-output", "qwen3-tts-custom.mp3");
        fs.writeFileSync(outputPath, result.audio);

        console.log("✅ Success!");
        console.log(`📁 Audio saved to: ${outputPath}`);
        console.log(`📊 Parameters: speed=1.2, pitch=1.1, volume=1.0`);
        console.log(`📊 Size: ${(result.audio.length / 1024).toFixed(2)} KB`);
    } catch (error: any) {
        console.error("❌ Error:", error.message);
    }

    // Test 3: English TTS
    console.log("\n\n🎵 Test 3: English Speech Synthesis");
    console.log("-".repeat(60));

    try {
        const result = await provider.synthesizeSpeech({
            model: "qwen3-tts-flash",
            text: "Hello! This is a test of Qwen3 TTS Flash in English. It supports multiple languages.",
            format: "mp3",
        });

        const outputPath = path.join(process.cwd(), "test-output", "qwen3-tts-english.mp3");
        fs.writeFileSync(outputPath, result.audio);

        console.log("✅ Success!");
        console.log(`📁 Audio saved to: ${outputPath}`);
        console.log(`📊 Size: ${(result.audio.length / 1024).toFixed(2)} KB`);
    } catch (error: any) {
        console.error("❌ Error:", error.message);
    }

    console.log("\n" + "=".repeat(60));
    console.log("✨ TTS tests completed!\n");
    console.log("💡 Check the test-output/ directory for generated audio files");
}

testQwen3TTS().catch(console.error);
