/**
 * Voice Recommender Module
 * 提取音线推荐核心逻辑为可复用函数
 * 可被 API 路由和内部调用使用
 */

import { genAI, MODEL_CONFIG } from "@/lib/gemini";
import { VOLCENGINE_VOICES, VOICE_CATEGORY_LABELS } from "@/lib/ttsAdapters/volcengineVoices";

export interface VoiceRecommendParams {
    name: string;
    gender?: string | null;
    ageRange?: string | null;
    personality?: string | null;
    description?: string | null;
    role?: string | null;
}

export interface VoiceRecommendation {
    voiceId: string;
    voiceName: string;
    voiceType: string;
    confidence: number;  // 0-100
    reason: string;
}

export interface VoiceRecommendResult {
    recommendations: VoiceRecommendation[];
    analysis: string;
}

/**
 * 根据角色属性智能推荐音色
 * @param params 角色属性参数
 * @returns 推荐结果，包含推荐列表和分析
 */
export async function recommendVoices(params: VoiceRecommendParams): Promise<VoiceRecommendResult> {
    // Filter voices by gender if specified
    let candidates = [...VOLCENGINE_VOICES];
    if (params.gender === "male" || params.gender === "female") {
        candidates = candidates.filter(v => v.gender === params.gender);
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
- 名称：${params.name}
- 性别：${params.gender || "未指定"}
- 年龄段：${params.ageRange || "未指定"}
- 性格描述：${params.personality || "未提供"}
- 角色介绍：${params.description || "未提供"}
- 角色类型：${params.role || "未指定"}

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

    return {
        recommendations,
        analysis: aiResult.analysis || "已根据角色属性分析推荐音色",
    };
}

/**
 * 为角色推荐最佳音色（只返回第一个推荐）
 * @param params 角色属性参数
 * @returns 最佳推荐的音色，或 null（如果失败）
 */
export async function recommendTopVoice(params: VoiceRecommendParams): Promise<VoiceRecommendation | null> {
    try {
        const result = await recommendVoices(params);
        return result.recommendations[0] || null;
    } catch (error) {
        console.error("[Voice Recommender] Error:", error);
        return null;
    }
}

/**
 * 根据性别快速获取默认音色（无需 AI 调用）
 * 用于 fallback 或快速配置
 */
export function getDefaultVoiceByGender(gender?: string | null): VoiceRecommendation {
    const candidates = gender === "female" || gender === "male"
        ? VOLCENGINE_VOICES.filter(v => v.gender === gender)
        : VOLCENGINE_VOICES;

    const voice = candidates[0];
    return {
        voiceId: voice.id,
        voiceName: voice.name,
        voiceType: voice.voiceType || "",
        confidence: 60,
        reason: "默认音色",
    };
}
