/**
 * AI Narrator Voice Recommendation API
 * 使用 Gemini AI 根据项目风格智能推荐旁白音色
 */

import { NextRequest, NextResponse } from "next/server";
import { genAI, MODEL_CONFIG, buildContentArray } from "@/lib/gemini";
import { VOLCENGINE_VOICES, VOICE_CATEGORY_LABELS } from "@/lib/ttsAdapters/volcengineVoices";

export interface NarratorRecommendRequest {
    projectStyle?: string;      // 项目美术风格 (e.g., "Noir", "Watercolor")
    comicMode?: string;         // 漫画模式 (normal, action, industrial)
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
        if (body.comicMode === "action") {
            styleHints.push("动作场面多", "需要气势", "节奏紧张");
        } else if (body.comicMode === "industrial") {
            styleHints.push("工业风格", "专业解说", "清晰准确");
        }

        if (body.projectStyle) {
            if (body.projectStyle.toLowerCase().includes("noir") ||
                body.projectStyle.toLowerCase().includes("黑白")) {
                styleHints.push("悬疑氛围", "深沉磁性");
            }
            if (body.projectStyle.toLowerCase().includes("epic") ||
                body.projectStyle.toLowerCase().includes("史诗")) {
                styleHints.push("史诗感", "宏大叙事", "权威感");
            }
            if (body.projectStyle.toLowerCase().includes("warm") ||
                body.projectStyle.toLowerCase().includes("温馨")) {
                styleHints.push("温暖亲切", "舒适放松");
            }
            if (body.projectStyle.toLowerCase().includes("children") ||
                body.projectStyle.toLowerCase().includes("儿童")) {
                styleHints.push("儿童向", "亲切友好", "故事感");
            }
        }

        const prompt = `你是一个专业的配音导演，需要为漫画/动画项目选择最合适的旁白音色。

## 项目信息：
- 美术风格：${body.projectStyle || "未指定"}
- 漫画模式：${body.comicMode || "normal"}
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

        const contents = buildContentArray(prompt);
        const response = await genAI.models.generateContent({
            model: MODEL_CONFIG.actionAnalysis, // Use a fast model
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
