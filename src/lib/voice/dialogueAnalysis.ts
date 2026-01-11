import { Character, VoiceConfig } from "@/types/episode";
import { parseAIResponse, clamp, isValidEnum } from '../ai/aiResponseParser';
import { unifiedAI } from "@/lib/ai/unifiedClient";
import { getEffectiveModel } from "@/lib/config/server";
import { logDirectorAudit } from "@/lib/audit/directorAudit";

/**
 * Analyze dialogue content to recommend voice parameters
 */
export async function analyzeDialogueForVoiceParams(
    dialogue: string,
    character: Character,
    emotion: string | null,
    episodeId?: string,
    panelId?: string
): Promise<Partial<VoiceConfig> & { confidence: number; reasoning: string }> {

    const prompt = `你是一位专业的语音参数分析师。分析这段对话，推荐语音参数。

## 对话内容
${dialogue}

## 角色信息
- 姓名: ${character.name}
- 性别: ${character.gender || "未指定"}
- 年龄范围: ${character.ageRange || "未指定"}
- 职业: ${character.profession || "未指定"}
- 性格: ${character.personality || "未指定"}
- 当前情绪: ${emotion || "未指定"}

## 分析任务
请分析对话内容，推荐以下语音参数：

1. **情绪强度分析**:
   - 从对话内容判断情绪强度（平静/中等/强烈）
   - 推荐 emotionVariation: true/false
   - 推荐 speed: slow/normal/fast

2. **语速暗示分析**:
   - 分析标点符号使用（感叹号、问号、省略号）
   - 分析句子长度和结构
   - 推荐 speed: slow/normal/fast

3. **角色特征分析**:
   - 结合角色属性（年龄、职业、性格）
   - 推荐 timbre: light/thick
   - 推荐 speechHabits（如果有明显特征）

4. **对话场景分析**:
   - 判断对话场景：正式/非正式、紧张/轻松
   - 影响 speed 和 emotionVariation

## 输出要求
返回 JSON 格式：
{
  "timbre": "light" | "thick" | null,
  "speed": "slow" | "normal" | "fast" | null,
  "emotionVariation": true | false | null,
  "speechHabits": "说话习惯描述" | null,
  "confidence": 0.0-1.0 (置信度),
  "reasoning": "详细说明推理逻辑"
}

只返回 JSON，不要其他文字。`;

    const startTime = performance.now();
    const modelName = getEffectiveModel("video_perception", "text");

    try {
        const response = await unifiedAI.models.generateContent({
            model: modelName,
            contents: [{ parts: [{ text: prompt }] }],
            config: {
                temperature: 0.3,
                responseMimeType: "application/json"
            }
        });

        const text = response.text || "";

        const validTimbres = ["light", "thick"] as const;
        const validSpeeds = ["slow", "normal", "fast"] as const;

        const parsed = parseAIResponse<Partial<VoiceConfig> & { confidence?: number; reasoning?: string }>(
            text,
            {},
            (val): val is Partial<VoiceConfig> & { confidence?: number; reasoning?: string } =>
                typeof val === 'object' && val !== null
        );

        const result: Partial<VoiceConfig> & { confidence: number; reasoning: string } = {
            timbre: parsed.timbre === null || isValidEnum(parsed.timbre, validTimbres)
                ? (parsed.timbre || undefined)
                : undefined,
            speed: parsed.speed === null || isValidEnum(parsed.speed, validSpeeds)
                ? (parsed.speed || undefined)
                : undefined,
            emotionVariation: typeof parsed.emotionVariation === 'boolean'
                ? parsed.emotionVariation
                : parsed.emotionVariation ?? undefined,
            speechHabits: typeof parsed.speechHabits === 'string' ? parsed.speechHabits : undefined,
            confidence: clamp(parsed.confidence ?? 0.7, 0.0, 1.0),
            reasoning: typeof parsed.reasoning === 'string' ? parsed.reasoning : "对话分析解析失败，使用默认值"
        };

        const durationMs = performance.now() - startTime;

        // Audit Log
        if (episodeId) {
            logDirectorAudit({
                episodeId,
                panelId,
                type: "VoiceDirector",
                action: "dialogue_analysis",
                input: { dialogue, characterName: character.name, emotion },
                output: result,
                metadata: {
                    confidence: result.confidence,
                    reasoning: result.reasoning,
                    durationMs: Math.round(durationMs),
                    model: modelName
                }
            });
        }

        return result;
    } catch (error) {
        console.error("Dialogue voice parameter analysis failed:", error);
        return {
            confidence: 0.0,
            reasoning: `对话分析失败: ${error instanceof Error ? error.message : "未知错误"}`
        };
    }
}
