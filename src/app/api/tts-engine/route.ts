import { NextResponse } from "next/server";
import { getEffectiveModel } from "@/lib/config/server";

/**
 * Resolve TTS engine from model name
 * @param ttsModel - The TTS model identifier from config
 * @returns The engine type: "minimax" | "volcengine" | "gemini"
 */
function resolveEngine(ttsModel: string): "minimax" | "volcengine" | "gemini" {
    if (ttsModel.includes("minimax")) {
        return "minimax";
    }
    if (ttsModel.includes("doubao") || ttsModel.includes("volcengine")) {
        return "volcengine";
    }
    return "gemini";
}

/**
 * GET /api/tts-engine
 * Returns the currently configured TTS engine based on config/ai.yaml
 */
export async function GET() {
    try {
        const ttsModel = getEffectiveModel("tts");
        const engine = resolveEngine(ttsModel);

        return NextResponse.json({
            engine,
            model: ttsModel,
        });
    } catch (error) {
        console.error("[TTS Engine API] Error:", error);
        return NextResponse.json(
            { error: "Failed to detect TTS engine" },
            { status: 500 }
        );
    }
}
