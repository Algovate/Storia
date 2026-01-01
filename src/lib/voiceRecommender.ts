/**
 * Voice Recommender Module
 * 提取音线推荐核心逻辑为可复用函数
 * 可被 API 路由和内部调用使用
 * 
 * 优化特性:
 * - 批量推荐：一次 AI 调用为多个角色推荐音色
 * - 智能默认：根据性别和年龄选择更合适的默认音色
 * - 性能日志：记录推荐耗时
 */

import { genAI, MODEL_CONFIG, buildContentArray } from "@/lib/gemini";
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

// 批量推荐结果
export interface BatchVoiceRecommendResult {
    [characterName: string]: VoiceRecommendation;
}

/**
 * 构建音色列表描述（复用）
 */
function buildVoiceDescriptions(gender?: string | null) {
    let candidates = [...VOLCENGINE_VOICES];
    if (gender === "male" || gender === "female") {
        candidates = candidates.filter(v => v.gender === gender);
    }

    return {
        candidates,
        descriptions: candidates.map(v => ({
            id: v.id,
            name: v.name,
            gender: v.gender,
            category: v.category ? VOICE_CATEGORY_LABELS[v.category] : "通用",
            ageGroup: v.ageGroup || "adult",
            tags: v.tags?.join("、") || "",
            description: v.description || "",
            hasEmotion: v.emotion && v.emotion.length > 0,
        }))
    };
}

/**
 * 根据角色属性智能推荐音色（单个角色）
 * @param params 角色属性参数
 * @returns 推荐结果，包含推荐列表和分析
 */
export async function recommendVoices(params: VoiceRecommendParams): Promise<VoiceRecommendResult> {
    const startTime = Date.now();
    const { candidates, descriptions } = buildVoiceDescriptions(params.gender);

    const prompt = `你是一个专业的配音导演，需要为动漫/漫画角色选择最合适的配音音色。

## 角色信息：
- 名称：${params.name}
- 性别：${params.gender || "未指定"}
- 年龄段：${params.ageRange || "未指定"}
- 性格描述：${params.personality || "未提供"}
- 角色介绍：${params.description || "未提供"}
- 角色类型：${params.role || "未指定"}

## 可用音色列表：
${JSON.stringify(descriptions, null, 2)}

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

    const contents = buildContentArray(prompt);
    const response = await genAI.models.generateContent({
        model: MODEL_CONFIG.actionAnalysis,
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
        const fallback = getSmartDefaultVoice(params.gender, params.ageRange);
        recommendations.push(fallback);
    }

    console.log(`[Voice Recommender] Single: ${params.name} in ${Date.now() - startTime}ms`);

    return {
        recommendations,
        analysis: aiResult.analysis || "已根据角色属性分析推荐音色",
    };
}

/**
 * 批量为多个角色推荐音色（一次 AI 调用）
 * 性能优化：减少 API 调用次数
 * @param characters 角色列表
 * @returns 每个角色的最佳推荐
 */
export async function recommendVoicesBatch(
    characters: VoiceRecommendParams[]
): Promise<BatchVoiceRecommendResult> {
    if (characters.length === 0) return {};

    const startTime = Date.now();

    // 如果只有一个角色，直接用单个推荐
    if (characters.length === 1) {
        const result = await recommendTopVoice(characters[0]);
        return result ? { [characters[0].name]: result } : {};
    }

    // 获取所有音色（不按性别过滤，因为有多个角色）
    const { candidates, descriptions } = buildVoiceDescriptions(null);

    // 构建角色列表描述
    const charactersDesc = characters.map((c, i) => ({
        index: i + 1,
        name: c.name,
        gender: c.gender || "未指定",
        ageRange: c.ageRange || "未指定",
        personality: c.personality || "未提供",
        description: c.description || "",
        role: c.role || "未指定",
    }));

    const prompt = `你是一个专业的配音导演，需要为多个动漫/漫画角色选择最合适的配音音色。

## 角色列表（共${characters.length}个）：
${JSON.stringify(charactersDesc, null, 2)}

## 可用音色列表：
${JSON.stringify(descriptions, null, 2)}

## 任务：
为每个角色选择最匹配的 1 个音色。

## 返回 JSON 格式：
{
  "assignments": [
    {
      "characterName": "角色名称",
      "voiceId": "音色ID",
      "confidence": 匹配度(0-100),
      "reason": "推荐理由（20字以内）"
    }
  ]
}

要求：
1. 每个角色必须有对应的音色
2. 音色必须在性别上匹配（男性角色用男声，女性角色用女声）
3. 尽量避免多个角色使用相同音色
4. 只输出 JSON，不要其他内容`;

    try {
        const contents = buildContentArray(prompt);
        const response = await genAI.models.generateContent({
            model: MODEL_CONFIG.actionAnalysis,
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
        const result: BatchVoiceRecommendResult = {};

        // 处理 AI 返回的分配结果
        for (const assignment of aiResult.assignments || []) {
            const voice = candidates.find(v => v.id === assignment.voiceId);
            if (voice) {
                result[assignment.characterName] = {
                    voiceId: voice.id,
                    voiceName: voice.name,
                    voiceType: voice.voiceType || "",
                    confidence: assignment.confidence || 80,
                    reason: assignment.reason || "AI推荐",
                };
            }
        }

        // 为未分配的角色使用智能默认值
        for (const char of characters) {
            if (!result[char.name]) {
                result[char.name] = getSmartDefaultVoice(char.gender, char.ageRange);
            }
        }

        console.log(`[Voice Recommender] Batch: ${characters.length} characters in ${Date.now() - startTime}ms`);
        return result;
    } catch (error) {
        console.error("[Voice Recommender] Batch failed, falling back to defaults:", error);

        // 失败时为所有角色使用智能默认值
        const result: BatchVoiceRecommendResult = {};
        for (const char of characters) {
            result[char.name] = getSmartDefaultVoice(char.gender, char.ageRange);
        }
        return result;
    }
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
 * 智能获取默认音色（根据性别和年龄）
 * 提供更准确的 fallback
 */
export function getSmartDefaultVoice(gender?: string | null, ageRange?: string | null): VoiceRecommendation {
    // 按性别过滤
    let candidates = gender === "female" || gender === "male"
        ? VOLCENGINE_VOICES.filter(v => v.gender === gender)
        : VOLCENGINE_VOICES;

    // 尝试按年龄段进一步筛选
    if (ageRange && candidates.length > 1) {
        const ageGroupMap: Record<string, string[]> = {
            "child": ["child", "teenager"],
            "teenager": ["teenager", "young"],
            "young": ["young", "adult"],
            "adult": ["adult"],
            "middle": ["adult", "middle"],
            "old": ["adult", "elderly"],
        };

        const targetGroups = ageGroupMap[ageRange.toLowerCase()] || ["adult"];
        const ageFiltered = candidates.filter(v =>
            targetGroups.includes(v.ageGroup || "adult")
        );

        if (ageFiltered.length > 0) {
            candidates = ageFiltered;
        }
    }

    const voice = candidates[0];
    return {
        voiceId: voice.id,
        voiceName: voice.name,
        voiceType: voice.voiceType || "",
        confidence: 60,
        reason: "智能默认",
    };
}

/**
 * 根据性别快速获取默认音色（无需 AI 调用）
 * 用于 fallback 或快速配置
 * @deprecated 使用 getSmartDefaultVoice 替代
 */
export function getDefaultVoiceByGender(gender?: string | null): VoiceRecommendation {
    return getSmartDefaultVoice(gender, null);
}

