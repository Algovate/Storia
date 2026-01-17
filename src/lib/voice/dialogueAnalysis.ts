import { Character, VoiceConfig } from "@/types/episode";
import { parseAIResponse, clamp, isValidEnum } from '../ai/aiResponseParser';
import { unifiedAI } from "@/lib/ai/unifiedClient";
import { getEffectiveModel } from "@/lib/config/server";

import { getTemplate, buildPrompt } from "@/lib/ai/story/templateUtils";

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

    const template = await getTemplate('dialogueAnalysis');
    const prompt = buildPrompt(template, {
        dialogue: dialogue,
        characterName: character.name,
        gender: character.gender || "未指定",
        ageRange: character.ageRange || "未指定",
        profession: character.profession || "未指定",
        personality: character.personality || "未指定",
        emotion: emotion || "未指定"
    });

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

        // const durationMs = performance.now() - startTime;

        // Audit Log
        if (episodeId) {
            const { voiceAudit } = await import("@/lib/audit/auditHelper");
            voiceAudit.log(
                "dialogue_analysis",
                episodeId,
                startTime,
                { dialogue, characterName: character.name, emotion },
                result,
                {
                    model: modelName,
                    confidence: result.confidence,
                    reasoning: result.reasoning
                },
                panelId
            );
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
