#!/usr/bin/env tsx

/**
 * Quick test for Qwen3 Max model
 * 
 * Usage:
 *   npx tsx scripts/test-qwen3-max.ts
 */

import { unifiedAI } from "../src/lib/ai/unifiedClient";

async function testQwen3Max() {
    console.log("🧪 Testing Qwen3 Max Model\n");

    try {
        const response = await unifiedAI.models.generateContent({
            model: "qwen3-max",
            contents: [
                {
                    role: "user",
                    parts: [{ text: "请用一段话介绍你自己，并说明你与 qwen-plus 的区别。" }]
                }
            ],
            config: {
                temperature: 0.7,
                maxOutputTokens: 200,
            }
        });

        console.log("✅ Model: qwen3-max");
        console.log("✅ Response:", response.text);
        console.log("📊 Usage:", response.usageMetadata);
        console.log("\n✨ Test completed successfully!\n");
    } catch (error: any) {
        console.error("❌ Error:", error.message);
        process.exit(1);
    }
}

testQwen3Max();
