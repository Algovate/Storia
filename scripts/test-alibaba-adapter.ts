#!/usr/bin/env tsx

/**
 * Test script for AlibabaAdapter (Unified TTS Interface)
 * 
 * Usage:
 *   npx tsx scripts/test-alibaba-adapter.ts
 */

import "dotenv/config";
import { AlibabaAdapter } from "../src/lib/adapters/tts/alibabaAdapter";
import * as fs from "fs";
import * as path from "path";

async function testAlibabaAdapter() {
    console.log("🧪 Testing AlibabaAdapter (Unified TTS Interface)\n");
    console.log("=".repeat(60));

    const adapter = new AlibabaAdapter();

    // Test 1: Get available voices
    console.log("\n📋 Test 1: Get Available Voices");
    console.log("-".repeat(60));

    const voices = adapter.getAvailableVoices();
    console.log(`✅ Found ${voices.length} voices:`);

    voices.forEach(voice => {
        console.log(`  - ${voice.id}: ${voice.name} (${voice.gender}, ${voice.language})`);
    });

    // Test 2: Check voice availability
    console.log("\n\n🔍 Test 2: Check Voice Availability");
    console.log("-".repeat(60));

    const testVoices = ["vc_female_shanshan", "vc_male_qingxin", "invalid_voice"];
    testVoices.forEach(voiceId => {
        const available = adapter.isVoiceAvailable(voiceId);
        console.log(`${available ? "✅" : "❌"} ${voiceId}: ${available ? "Available" : "Not available"}`);
    });

    // Test 3: Generate speech with default voice
    console.log("\n\n🎵 Test 3: Generate Speech (Default Voice - zhixiaobai)");
    console.log("-".repeat(60));

    try {
        const result = await adapter.generateSpeech({
            text: "你好！这是使用统一 TTS 接口的阿里云语音合成测试。",
            voiceId: "vc_female_zhixiaobai",
            speed: 1.0,
            volume: 1.0,
        });

        const outputDir = path.join(process.cwd(), "test-output");
        if (!fs.existsSync(outputDir)) {
            fs.mkdirSync(outputDir, { recursive: true });
        }

        const outputPath = path.join(outputDir, "adapter-test-default.mp3");
        fs.writeFileSync(outputPath, result.audioData);

        console.log("✅ Success!");
        console.log(`📁 Audio saved to: ${outputPath}`);
        console.log(`📊 Format: ${result.format}`);
        console.log(`📊 Size: ${(result.audioData.length / 1024).toFixed(2)} KB`);
        console.log(`⏱️  Duration: ${result.duration}ms`);
    } catch (error: any) {
        console.error("❌ Error:", error.message);
    }

    // Test 4: Generate speech with emotion voice
    console.log("\n\n🎭 Test 4: Generate Speech (Emotion Voice - aijia)");
    console.log("-".repeat(60));

    try {
        const result = await adapter.generateSpeech({
            text: "今天天气真好，我感到非常开心！",
            voiceId: "vc_female_aijia",
            emotion: "happy",
            speed: 1.1,
        });

        const outputPath = path.join(process.cwd(), "test-output", "adapter-test-emotion.mp3");
        fs.writeFileSync(outputPath, result.audioData);

        console.log("✅ Success!");
        console.log(`📁 Audio saved to: ${outputPath}`);
        console.log(`📊 Size: ${(result.audioData.length / 1024).toFixed(2)} KB`);
        console.log(`⏱️  Duration: ${result.duration}ms`);
    } catch (error: any) {
        console.error("❌ Error:", error.message);
    }

    // Test 5: Generate speech with male voice
    console.log("\n\n👨 Test 5: Generate Speech (Male Voice - qingxin)");
    console.log("-".repeat(60));

    try {
        const result = await adapter.generateSpeech({
            text: "大家好，我是宇儿，很高兴为您服务。",
            voiceId: "vc_male_yuer",
            speed: 0.9,
            pitch: 1.0,
        });

        const outputPath = path.join(process.cwd(), "test-output", "adapter-test-male.mp3");
        fs.writeFileSync(outputPath, result.audioData);

        console.log("✅ Success!");
        console.log(`📁 Audio saved to: ${outputPath}`);
        console.log(`📊 Size: ${(result.audioData.length / 1024).toFixed(2)} KB`);
        console.log(`⏱️  Duration: ${result.duration}ms`);
    } catch (error: any) {
        console.error("❌ Error:", error.message);
    }

    // Test 6: English voice
    console.log("\n\n🌍 Test 6: Generate Speech (English Voice - Emily)");
    console.log("-".repeat(60));

    try {
        const result = await adapter.generateSpeech({
            text: "Hello! This is a test of the Alibaba TTS adapter with English voice.",
            voiceId: "vc_english_emily",
            speed: 1.0,
        });

        const outputPath = path.join(process.cwd(), "test-output", "adapter-test-english.mp3");
        fs.writeFileSync(outputPath, result.audioData);

        console.log("✅ Success!");
        console.log(`📁 Audio saved to: ${outputPath}`);
        console.log(`📊 Size: ${(result.audioData.length / 1024).toFixed(2)} KB`);
        console.log(`⏱️  Duration: ${result.duration}ms`);
    } catch (error: any) {
        console.error("❌ Error:", error.message);
    }

    console.log("\n" + "=".repeat(60));
    console.log("✨ Adapter tests completed!\n");
    console.log("💡 All voices are now accessible through the unified TTSAdapter interface");
}

testAlibabaAdapter().catch(console.error);
