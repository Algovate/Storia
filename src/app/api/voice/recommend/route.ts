/**
 * AI Voice Recommendation API
 * 使用 Gemini AI 根据角色属性智能推荐音色
 */

import { NextResponse } from "next/server";
import { genAI, MODEL_CONFIG } from "@/lib/gemini";
import { VOLCENGINE_VOICES, VOICE_CATEGORY_LABELS } from "@/lib/ttsAdapters/volcengineVoices";
import type { TTSVoice } from "@/lib/ttsAdapters/types";

export interface VoiceRecommendRequest {
    name: string;
    gender?: string;
    ageRange?: string;
    personality?: string;
    description?: string;
    role?: string;  // protagonist, antagonist, supporting, narrator
}

export interface VoiceRecommendation {
    voiceId: string;
    voiceName: string;
    voiceType: string;
    confidence: number;  // 0-100
    reason: string;
}

export interface VoiceRecommendResponse {
    recommendations: VoiceRecommendation[];
    analysis: string;
}

export async function POST(request: Request) {
    try {
        const body: VoiceRecommendRequest = await request.json();

        // Filter voices by gender if specified
        let candidates = [...VOLCENGINE_VOICES];
        if (body.gender === "male" || body.gender === "female") {
            candidates = candidates.filter(v => v.gender === body.gender);
        }

        // Build voice list description for AI
        const voiceDescriptions = candidates.map(v => ({
            id: v.id,
            name: v.name,
            gender: v.gender,
            category: v.category ? VOICE_CATEGORY_LABELS[v.category] : "通用",
            ageGroup: v.ageGroup || "adult",
            tags: v.tags?.join("、") || "",
            description: v.description || "",
            hasEmotion: v.emotion && v.emotion.length > 0,
        }));

        const prompt = `你是一个专业的配音导演，需要为动漫/漫画角色选择最合适的配音音色。

## 角色信息：
- 名称：${body.name}
- 性别：${body.gender || "未指定"}
- 年龄段：${body.ageRange || "未指定"}
- 性格描述：${body.personality || "未提供"}
- 角色介绍：${body.description || "未提供"}
- 角色类型：${body.role || "未指定"}

## 可用音色列表：
${JSON.stringify(voiceDescriptions, null, 2)}

## 任务：
请根据角色的性格、年龄、背景选择最匹配的 3 个音色。

## 返回 JSON 格式：
{
  "recommendations": [
    {
      "voiceId": "音色ID",
      "confidence": 匹配度(0-100),
      "reason": "推荐理由（30字以内）"
    }
  ],
  "analysis": "角色音色分析（50字以内）"
}

要求：
1. 首选音色必须在性别和年龄上匹配
2. 考虑角色性格与音色标签的契合度
3. 多情感音色适合情绪丰富的角色
4. confidence 表示匹配程度，最高的排第一
5. 只输出 JSON，不要其他内容`;

        const response = await genAI.models.generateContent({
            model: MODEL_CONFIG.actionAnalysis, // Use a fast model
            contents: prompt,
            config: {
                responseMimeType: "application/json",
            },
        });

        const text = response.text || "";

        if (!text.trim()) {
            throw new Error("Empty response from AI");
        }

        const aiResult = JSON.parse(text);

        // Enrich with voice details
        const recommendations: VoiceRecommendation[] = aiResult.recommendations
            .map((rec: { voiceId: string; confidence: number; reason: string }) => {
                const voice = candidates.find(v => v.id === rec.voiceId);
                if (!voice) return null;
                return {
                    voiceId: voice.id,
                    voiceName: voice.name,
                    voiceType: voice.voiceType || "",
                    confidence: rec.confidence,
                    reason: rec.reason,
                };
            })
            .filter((r: VoiceRecommendation | null): r is VoiceRecommendation => r !== null);

        // Fallback if AI didn't return valid recommendations
        if (recommendations.length === 0) {
            const fallback = candidates[0];
            recommendations.push({
                voiceId: fallback.id,
                voiceName: fallback.name,
                voiceType: fallback.voiceType || "",
                confidence: 70,
                reason: "默认推荐",
            });
        }

        return NextResponse.json({
            recommendations,
            analysis: aiResult.analysis || "已根据角色属性分析推荐音色",
        });
    } catch (error) {
        console.error("[Voice Recommend] Error:", error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : "Failed to recommend voice" },
            { status: 500 }
        );
    }
}
