/**
 * Voice Preview API
 * POST /api/voice/preview
 * 
 * Generate a short voice preview for testing character voices
 */

import { NextRequest, NextResponse } from "next/server";
import { getTTSAdapter, type TTSEngine, VOLCENGINE_VOICES, DEFAULT_VOLCENGINE_VOICE } from "@/lib/adapters/tts";
import { VOICES } from "@/lib/voice/constants";

// Sample texts for voice preview (Chinese)
const PREVIEW_TEXTS = [
    "你好，我是这个角色的声音。让我们开始这段精彩的故事吧！",
    "很高兴见到你！这就是我说话的方式，你觉得怎么样？",
    "每一个故事都有它独特的开篇，而我将为你讲述这一切。",
];

export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { voiceId, ttsEngine = "volcengine", text } = body as {
            voiceId: string;
            ttsEngine?: TTSEngine;
            text?: string;
        };

        if (!voiceId) {
            return NextResponse.json(
                { error: "voiceId is required" },
                { status: 400 }
            );
        }

        // Use provided text or random sample
        const previewText = text || PREVIEW_TEXTS[Math.floor(Math.random() * PREVIEW_TEXTS.length)];

        console.log(`[Voice Preview] Generating preview: voiceId=${voiceId}, engine=${ttsEngine}`);

        const adapter = getTTSAdapter(ttsEngine);

        // Resolve voice ID based on engine
        let resolvedVoiceId = voiceId;
        if (ttsEngine === "volcengine") {
            // Check if it's a Volcengine voice ID
            if (!VOLCENGINE_VOICES.some(v => v.id === voiceId)) {
                // Try to map from Gemini voice ID to Volcengine
                const geminiVoice = VOICES.find(v => v.id === voiceId);
                if (geminiVoice) {
                    // Map based on gender
                    resolvedVoiceId = geminiVoice.gender === "female"
                        ? "vc_female_young"
                        : DEFAULT_VOLCENGINE_VOICE;
                } else {
                    resolvedVoiceId = DEFAULT_VOLCENGINE_VOICE;
                }
            }
        }

        const result = await adapter.generateSpeech({
            text: previewText,
            voiceId: resolvedVoiceId,
        });

        // Map format to MIME type
        const mimeType = result.format === 'mp3' ? 'audio/mpeg' : `audio/${result.format}`;

        // Return audio as stream
        return new NextResponse(new Uint8Array(result.audioData), {
            headers: {
                "Content-Type": mimeType,
                "X-Audio-Duration": (result.duration || 0).toString(),
                "X-Voice-Id": resolvedVoiceId,
            }
        });

    } catch (error) {
        console.error("[Voice Preview] Error:", error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : "Failed to generate voice preview" },
            { status: 500 }
        );
    }
}
