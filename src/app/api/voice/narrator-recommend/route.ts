/**
 * AI Narrator Voice Recommendation API
 * 使用 Gemini AI 根据项目风格智能推荐旁白音色
 */

import { NextRequest, NextResponse } from "next/server";
import { unifiedAI as genAI } from "@/lib/ai/unifiedClient";
import { buildContentArray } from "@/lib/ai/config";
import { getEffectiveModel } from "@/lib/config/server";
import { VOLCENGINE_VOICES, VOICE_CATEGORY_LABELS } from "@/lib/adapters/tts/volcengineVoices";
import { MINIMAX_VOICES } from "@/lib/adapters/tts/minimaxVoices";
import { getTemplate, buildPrompt } from "@/lib/ai/story/templateUtils";

export interface NarratorRecommendRequest {
    representationType?: string; // 表现类型 (comic, live_action, anime, etc.)
    stylePreset?: string;        // 类型内风格
    styleDetail?: string;        // 细化描述
    description?: string;       // 项目描述
    storyMood?: string;         // 故事情绪基调
    ttsEngine?: string;         // "volcengine" | "minimax"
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
        const allVoices = body.ttsEngine === "minimax" ? MINIMAX_VOICES : VOLCENGINE_VOICES;
        const narratorVoices = allVoices.filter(v =>
            v.category === "narrator" ||
            (body.ttsEngine === "minimax"
                ? ["female-tianmei", "female-shaonv", "female-yujie", "female-chengshu", "English_Insightful_Speaker"].includes(v.id)
                : ["vc_shenyeboke_emo", "vc_yuanboxiaoshu"].includes(v.id))
        );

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

        const template = await getTemplate('narratorRecommend');
        const prompt = buildPrompt(template, {
            representationType: body.representationType || "未指定",
            stylePreset: body.stylePreset || "默认",
            styleDetail: body.styleDetail || "未指定",
            description: body.description || "未提供",
            storyMood: body.storyMood || "未指定",
            styleHints: styleHints.length > 0 ? styleHints.join("、") : "通用",
            voiceDescriptions: JSON.stringify(voiceDescriptions, null, 2)
        });

        const parts = buildContentArray(prompt);
        const contents = [{ parts }];
        const response = await genAI.models.generateContent({
            model: getEffectiveModel("action_analysis"), // Use a fast model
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
