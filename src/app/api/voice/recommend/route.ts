/**
 * AI Voice Recommendation API
 * 使用 Gemini AI 根据角色属性智能推荐音色
 */

import { NextResponse } from "next/server";
import { recommendVoices, VoiceRecommendParams, VoiceRecommendation, VoiceRecommendResult } from "@/lib/voice/recommender";

// Re-export types for API consumers
export type { VoiceRecommendParams as VoiceRecommendRequest, VoiceRecommendation, VoiceRecommendResult as VoiceRecommendResponse };

export async function POST(request: Request) {
    try {
        const body: VoiceRecommendParams = await request.json();

        const result = await recommendVoices(body);

        return NextResponse.json(result);
    } catch (error) {
        console.error("[Voice Recommend] Error:", error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : "Failed to recommend voice" },
            { status: 500 }
        );
    }
}
