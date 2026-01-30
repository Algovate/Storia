/**
 * Shot Timeline Planner
 * AI-driven generation of Shot Timeline plans for panels
 */

import { getEffectiveModel } from "@/lib/config/server";
import { getModelsConfig } from "@/lib/config/loader";
import { unifiedAI } from "./unifiedClient";
import { parseAIResponse } from "./aiResponseParser";
import { normalizePhase } from "@/lib/video/utils/phaseNormalizer";
import type { ShotTimelinePlan } from "@/types/keyframes";

export interface ShotTimelineInput {
    action: string;
    sceneDescription?: string | null;
    emotion?: string | null;
    mood?: string | null;
    cameraMotion?: string | null;
    cameraType?: string | null;
    focalLength?: string | null;
    /** 首帧静态画面描述，用于对齐 Phase 1 初始状态 */
    startFrameDescription?: string | null;
    dialogue?: string | null;
    narration?: string | null;
    duration: number;
    visualEnrichment?: Record<string, unknown> | null;
    previousPanelContext?: {
        action?: string;
        emotion?: string | null;
        cameraMotion?: string | null;
        transitionType?: string | null;
    } | null;
    dryRun?: boolean;
    model?: string;
}

/**
 * Generate Shot Timeline plan using AI analysis
 */
export async function generateShotTimelinePlan(
    input: ShotTimelineInput
): Promise<ShotTimelinePlan> {
    const modelName = input.model || getEffectiveModel("shot_timeline_analysis", "text");

    const prompt = buildShotTimelinePrompt(input);

    if (input.dryRun) {

        return {
            prompt,
            model: modelName,
            config: {
                temperature: 0.85,
                responseMimeType: "application/json",
            },
            inputs: input,
        } as unknown as ShotTimelinePlan;
    }

    // Get model max_output_tokens from config, default to 20480 for gemini-3-flash
    let maxOutputTokens = 20480;
    try {
        const modelsConfig = getModelsConfig();
        const canonicalModelName = modelName.replace(/^models\//, ""); // Remove "models/" prefix if present
        const modelConfig = modelsConfig.text_models?.[canonicalModelName];
        if (modelConfig?.max_output_tokens) {
            maxOutputTokens = modelConfig.max_output_tokens;
        }
    } catch (error) {
        console.warn("[ShotTimeline] Failed to get model config, using default maxOutputTokens:", error);
    }

    try {
        const response = await unifiedAI.models.generateContent({
            model: modelName,
            contents: [{ parts: [{ text: prompt }] }],
            config: {
                temperature: 0.85,
                responseMimeType: "application/json",
                maxOutputTokens,
                safetySettings: [
                    { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
                    { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
                    { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
                    { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
                    { category: "HARM_CATEGORY_CIVIC_INTEGRITY", threshold: "BLOCK_NONE" }
                ],
            }
        });

        const text = response.text || "";

        // Check for MAX_TOKENS finishReason (response was truncated)
        const finishReason = response.candidates?.[0]?.finishReason;
        if (finishReason === "MAX_TOKENS") {
            const usageMetadata = response.usageMetadata;
            const errorMessage = `AI response was truncated due to MAX_TOKENS limit. ` +
                `Current maxOutputTokens: ${maxOutputTokens}. ` +
                `Response length: ${text.length} characters. ` +
                (usageMetadata ? `Tokens used: ${JSON.stringify(usageMetadata)}. ` : "") +
                `Please increase maxOutputTokens or simplify the prompt. ` +
                `Response preview: ${text.substring(0, 500)}...`;

            console.error("[ShotTimeline] MAX_TOKENS truncation detected", {
                model: modelName,
                maxOutputTokens,
                responseLength: text.length,
                finishReason,
                usageMetadata,
                responsePreview: text.substring(0, 1000),
            });

            throw new Error(errorMessage);
        }

        // Log raw response for debugging (truncated if too long)
        if (!text.trim()) {
            const finishReasonInfo = finishReason ? ` FinishReason: ${finishReason}.` : "";
            console.error("[ShotTimeline] AI returned empty response text", {
                model: modelName,
                finishReason,
                usageMetadata: response.usageMetadata,
            });
            throw new Error(`AI returned empty response text.${finishReasonInfo}`);
        }

        // Try to parse and validate
        let parsed: ShotTimelinePlan;
        try {
            parsed = parseAIResponse<ShotTimelinePlan>(
                text,
                { phaseCount: 0, phases: [] },
                (val): val is ShotTimelinePlan => {
                    return (
                        typeof val === "object" &&
                        val !== null &&
                        typeof (val as ShotTimelinePlan).phaseCount === "number" &&
                        Array.isArray((val as ShotTimelinePlan).phases)
                    );
                }
            );
        } catch (parseError) {
            console.error("[ShotTimeline] Failed to parse AI response:", {
                error: parseError,
                responsePreview: text.substring(0, 500),
                actionPreview: input.action.substring(0, 100)
            });
            throw new Error(
                `Failed to parse AI response: ${parseError instanceof Error ? parseError.message : String(parseError)}. ` +
                `Response preview: ${text.substring(0, 200)}...`
            );
        }

        // Validate phases - must not be empty
        if (!parsed.phases || parsed.phases.length === 0) {
            // Log detailed diagnostic information
            const usageMetadata = response.usageMetadata;
            console.error("[ShotTimeline] AI returned empty phases array", {
                model: modelName,
                maxOutputTokens,
                finishReason,
                usageMetadata,
                action: input.action.substring(0, 200),
                sceneDescription: input.sceneDescription,
                duration: input.duration,
                parsedPhaseCount: parsed.phaseCount,
                parsedPhasesLength: parsed.phases?.length || 0,
                responseLength: text.length,
                rawResponsePreview: text.substring(0, 1000),
                hasPhasesField: 'phases' in parsed,
                phasesType: typeof parsed.phases,
                parsedKeys: Object.keys(parsed)
            });

            const errorMessage = `AI returned empty phases array for action: "${input.action.substring(0, 100)}...". ` +
                `Parsed phaseCount: ${parsed.phaseCount}, phases length: ${parsed.phases?.length || 0}. ` +
                `This indicates the AI model failed to generate a valid shot timeline plan. ` +
                (finishReason ? `FinishReason: ${finishReason}. ` : "") +
                (usageMetadata ? `Tokens used: ${JSON.stringify(usageMetadata)}. ` : "") +
                `Response length: ${text.length} characters. ` +
                `Raw response preview: ${text.substring(0, 300)}...`;

            throw new Error(errorMessage);
        }

        // Validate and normalize phases
        if (parsed.phases.length > 9) {
            console.warn(`[ShotTimeline] Phase count ${parsed.phases.length} exceeds maximum 9, truncating`);
            parsed.phases = parsed.phases.slice(0, 9);
            parsed.phaseCount = parsed.phases.length;
        }

        // Ensure phases are sorted by startTime
        parsed.phases.sort((a, b) => a.startTime - b.startTime);

        // Normalize phases
        const totalPhases = parsed.phases.length;
        parsed.phases = parsed.phases.map((phase, index) => normalizePhase(phase, index, input.duration, totalPhases));

        return parsed;
    } catch (error) {
        console.error("[ShotTimeline] Generation failed:", error);
        // Throw error instead of returning fallback plan
        throw error;
    }
}

/**
 * Build the AI prompt for Shot Timeline generation
 */
function buildShotTimelinePrompt(input: ShotTimelineInput): string {
    const {
        action,
        sceneDescription,
        emotion,
        mood,
        cameraMotion,
        cameraType,
        focalLength,
        startFrameDescription,
        dialogue,
        narration,
        duration,
        visualEnrichment,
        previousPanelContext,
    } = input;

    let prompt = `你是一位专业的AI视频镜头时间轴规划专家。现在你需要为一个分镜生成Shot Timeline（镜头时间轴），总时长是${duration}秒。目标是生成一份结构清晰、逻辑连贯的Timeline，用于指导Sora视频生成。

**核心要求：JSON格式必须合法且完整。描述要准确、简洁，避免过度冗长导致输出截断。**

## 分镜信息
- 动作描述：${action}
- 场景描述：${sceneDescription || '未指定'}
- 情绪/气氛：${emotion || '未指定'} / ${mood || '未指定'}
- 镜头运动：${cameraMotion || '未指定'}
- 景别：${cameraType || '未指定'}
- 焦距：${focalLength || '未指定'}
- 首帧画面描述：${startFrameDescription || '未指定'}
- 对白：${dialogue || '无'}
- 旁白：${narration || '无'}
- 视觉增强信息：${visualEnrichment ? JSON.stringify(visualEnrichment) : '无'}`;

    if (startFrameDescription?.trim()) {
        prompt += `\n\n**首帧对齐**：Phase 1 须与首帧画面描述一致。`;
    }

    if (previousPanelContext) {
        prompt += `\n## 上一个分镜信息
- 结束动作：${previousPanelContext.action || '未指定'}
- 结束情绪：${previousPanelContext.emotion || '未指定'}
- 镜头运动：${previousPanelContext.cameraMotion || '未指定'}
- 转场类型：${previousPanelContext.transitionType || 'cut'}`;
    }

    const hasDialogue = !!dialogue && dialogue !== "无";
    const hasNarration = !!narration && narration !== "无";
    const hasEmotion = !!emotion && emotion !== "未指定";

    let suggestedMin = 1;
    let suggestedMax = Math.min(9, Math.max(3, Math.round(duration / 2)));

    if (duration >= 6) {
        suggestedMin = Math.max(suggestedMin, 3); // Reduced from 5
        suggestedMax = Math.max(suggestedMax, 6); // Reduced from 7
    }
    if (hasDialogue || hasNarration) {
        suggestedMin = Math.max(suggestedMin, 3); // Reduced from 5
    }

    suggestedMin = Math.min(Math.max(suggestedMin, 1), 9);
    suggestedMax = Math.min(Math.max(suggestedMax, suggestedMin), 9);

    const phaseSuggestion = `推荐使用 ${suggestedMin}-${suggestedMax} 个 Phase。`;

    prompt += `
## 任务要求
生成Shot Timeline规划。
${phaseSuggestion}

要求：
1. 识别动作的关键转折点作为Phase边界。
2. Phase数量适中，确保每个Phase都有明确的视觉变化。
3. **每个Phase包含**：
   - 起始/结束时间
   - **画面描述** (sceneDescription): 简洁具体的环境与构图描述。
   - **动作描述** (action): 具体的动作与表演。
   - **综合描述** (description): 整合动作、镜头、光影的综合描述。
   - **相机的技术参数** (cameraInfo)
4. **简洁性**：所有描述必须精炼，不要写长篇大论。确保生成的JSON字符数在限制范围内。

## 输出格式
**只返回JSON，不要包含markdown代码块标记或其他文本**：
{
  "phaseCount": 数字,
  "phases": [
    {
      "startTime": 绝对秒数 (如 0.0),
      "endTime": 绝对秒数 (如 2.4),
      "label": "Phase标题 (中文, 如 'C01 - 角色登场')",
      "sceneDescription": "画面描述 (中文, 简洁具体, 如 '晨光透入，角色手握门把。')",
      "action": "动作描述 (中文, 简洁具体, 如 '缓慢推门，停顿片刻。')",
      "dialogue": "对白 (按需)",
      "narration": "旁白 (按需)",
      "description": "综合视觉描述 (中文, 整合动作镜头光影, 如 '镜头推进，聚焦手部动作，晨光营造期待感。')",
      "cameraInfo": "镜头参数 (如 '35mm, 缓慢推进')",
      "purpose": "目的 (中文)"
    }
  ],
  "reasoning": "规划简述 (中文)"
}`;

    return prompt;
}


