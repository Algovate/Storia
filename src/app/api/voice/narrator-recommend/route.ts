/**
 * AI Narrator Voice Recommendation API
 * 使用 Gemini AI 根据项目风格智能推荐旁白音色
 */

import { NextRequest, NextResponse } from "next/server";
import { unifiedAI as genAI } from "@/lib/ai/unifiedClient";
import { buildContentArray } from "@/lib/geminiConfig";
import { getEffectiveModel } from "@/lib/config/server";
import { VOLCENGINE_VOICES, VOICE_CATEGORY_LABELS } from "@/lib/ttsAdapters/volcengineVoices";

export interface NarratorRecommendRequest {
    representationType?: string; // 表现类型 (comic, live_action, anime, etc.)
    stylePreset?: string;        // 类型内风格
    styleDetail?: string;        // 细化描述
    description?: string;       // 项目描述
    storyMood?: string;         // 故事情绪基调
}

export interface NarratorRecommendation {
    voiceId: string;
    voiceName: string;
    voiceType: string;
    confidence: number;  // 0-100
    reason: string;
}

export interface NarratorRecommendResponse {
    recommendations: NarratorRecommendation[];
    analysis: string;
}

export async function POST(request: NextRequest) {
    try {
        const body: NarratorRecommendRequest = await request.json();

        // Filter to narrator category voices only
        const narratorVoices = VOLCENGINE_VOICES.filter(v => v.category === "narrator");

        // Build voice list description for AI
        const voiceDescriptions = narratorVoices.map(v => ({
            id: v.id,
            name: v.name,
            gender: v.gender,
            category: v.category ? VOICE_CATEGORY_LABELS[v.category] : "旁白",
            tags: v.tags?.join("、") || "",
            description: v.description || "",
        }));

        // Determine style keywords for recommendation
        const styleHints: string[] = [];
        if (body.stylePreset === "action") {
            styleHints.push("动作场面多", "需要气势", "节奏紧张");
        }
        if (body.representationType === "live_action") {
            styleHints.push("写实表达", "真实叙述");
        } else if (body.representationType === "anime") {
            styleHints.push("动画质感", "情绪化表达");
        } else if (body.representationType === "illustration") {
            styleHints.push("艺术化叙述", "柔和语气");
        } else if (body.representationType === "three_d") {
            styleHints.push("科技感", "空间感");
        }

        if (body.styleDetail) {
            const styleDetail = body.styleDetail.toLowerCase();
            if (styleDetail.includes("noir") ||
                styleDetail.includes("黑白")) {
                styleHints.push("悬疑氛围", "深沉磁性");
            }
            if (styleDetail.includes("epic") ||
                styleDetail.includes("史诗")) {
                styleHints.push("史诗感", "宏大叙事", "权威感");
            }
            if (styleDetail.includes("warm") ||
                styleDetail.includes("温馨")) {
                styleHints.push("温暖亲切", "舒适放松");
            }
            if (styleDetail.includes("children") ||
                styleDetail.includes("儿童")) {
                styleHints.push("儿童向", "亲切友好", "故事感");
            }
        }

        const prompt = `你是一个专业的配音导演，需要为项目选择最合适的旁白音色。

## 项目信息：
- 表现类型：${body.representationType || "未指定"}
- 类型内风格：${body.stylePreset || "默认"}
- 细化描述：${body.styleDetail || "未指定"}
- 项目描述：${body.description || "未提供"}
- 故事情绪：${body.storyMood || "未指定"}
- 风格特点：${styleHints.length > 0 ? styleHints.join("、") : "通用"}

## 可用旁白音色：
${JSON.stringify(voiceDescriptions, null, 2)}

## 任务：
请根据项目风格选择最匹配的旁白音色，按推荐度排序。

## 返回 JSON 格式：
{
  "recommendations": [
    {
      "voiceId": "音色ID",
      "confidence": 匹配度(0-100),
      "reason": "推荐理由（20字以内）"
    }
  ],
  "analysis": "项目旁白风格分析（30字以内）"
}

要求：
1. 必须从提供的旁白音色列表中选择
2. 考虑项目风格与音色特点的契合度
3. 悬疑项目适合深沉音色，儿童项目适合温柔音色
4. 返回所有可用音色的推荐排序
5. 只输出 JSON，不要其他内容`;

        const parts = buildContentArray(prompt);
        const contents = [{ parts }];
        const response = await genAI.models.generateContent({
            model: getEffectiveModel("action_analysis", "text"), // Use a fast model
            contents,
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
        const recommendations: NarratorRecommendation[] = aiResult.recommendations
            .map((rec: { voiceId: string; confidence: number; reason: string }) => {
                const voice = narratorVoices.find(v => v.id === rec.voiceId);
                if (!voice) return null;
                return {
                    voiceId: voice.id,
                    voiceName: voice.name,
                    voiceType: voice.voiceType || "",
                    confidence: rec.confidence,
                    reason: rec.reason,
                };
            })
            .filter((r: NarratorRecommendation | null): r is NarratorRecommendation => r !== null);

        // Fallback if AI didn't return valid recommendations
        if (recommendations.length === 0) {
            const fallback = narratorVoices[0];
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
            analysis: aiResult.analysis || "已根据项目风格分析推荐旁白音色",
        });
    } catch (error) {
        console.error("[Narrator Recommend] Error:", error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : "Failed to recommend narrator voice" },
            { status: 500 }
        );
    }
}
