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

    // Get model max_output_tokens from config, default to 8192 for gemini-3-flash
    let maxOutputTokens = 8192;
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

    let prompt = `你是一位专业的AI视频镜头时间轴规划专家，拥有10年的动态漫画制作经验。现在你需要为一个分镜生成Shot Timeline（镜头时间轴），总时长是${duration}秒，用于控制单个Sora视频clip内部的完整视觉演变（包括动作、镜头运动、光线、特效等）。为了获得更细致、专业的视觉叙事，请优先使用较多的 Phase，将关键动作、情绪变化和镜头运动拆分得更精细。

**核心要求：每个Phase的描述必须丰富、细腻、有节奏、有变化**
- **丰富**：包含详细的视觉细节、情绪层次、镜头语言，避免简单重复
- **细腻**：捕捉动作的微妙变化、情绪的细微转折、光线的微妙变化
- **有节奏**：通过描述密度、动作强度、镜头运动速度体现节奏感
- **有变化**：每个Phase之间要有明显对比，避免单调重复，强调视觉和情绪的演变

## 分镜信息
- 动作描述：${action}
- 场景描述：${sceneDescription || '未指定'}
- 情绪/气氛：${emotion || '未指定'} / ${mood || '未指定'}
- 镜头运动：${cameraMotion || '未指定'}
- 景别：${cameraType || '未指定'}
- 焦距：${focalLength || '未指定'}
- 首帧画面描述（用于对齐 Phase 1 初始状态）：${startFrameDescription || '未指定'}
- 对白：${dialogue || '无'}
- 旁白：${narration || '无'}
- 视觉增强信息：${visualEnrichment ? JSON.stringify(visualEnrichment) : '无'}`;

    if (startFrameDescription?.trim()) {
        prompt += `

**首帧对齐**：Phase 1 须与上述首帧画面描述一致，描述该分镜起始瞬间的静态构图、角色位置与光影，再在后续 Phase 中呈现动作与镜头演变。`;
    }

    if (previousPanelContext) {
        prompt += `\n## 上一个分镜信息（用于连贯性分析）
- 结束动作：${previousPanelContext.action || '未指定'}
- 结束情绪：${previousPanelContext.emotion || '未指定'}
- 镜头运动：${previousPanelContext.cameraMotion || '未指定'}
- 转场类型：${previousPanelContext.transitionType || 'cut'}`;
    }

    // 根据输入特征给出推荐的 Phase 数量范围，引导模型更细致地拆分
    const hasDialogue = !!dialogue && dialogue !== "无";
    const hasNarration = !!narration && narration !== "无";
    const hasEmotion = !!emotion && emotion !== "未指定";

    let suggestedMin = 1;
    let suggestedMax = Math.min(9, Math.max(3, Math.round(duration / 2)));

    if (duration >= 6) {
        suggestedMin = Math.max(suggestedMin, 5);
        suggestedMax = Math.max(suggestedMax, 7);
    }
    if (hasDialogue || hasNarration) {
        suggestedMin = Math.max(suggestedMin, 5);
    }
    if (hasEmotion) {
        suggestedMin = Math.max(suggestedMin, 6);
    }

    // Clamp to valid range
    suggestedMin = Math.min(Math.max(suggestedMin, 1), 9);
    suggestedMax = Math.min(Math.max(suggestedMax, suggestedMin), 9);

    const phaseSuggestion = `额外要求：基于当前分镜特征，推荐使用大约 ${suggestedMin}-${suggestedMax} 个 Phase，以捕捉动作细节、情绪微妙变化和镜头运动节奏。请在该范围内选择尽量丰富但不过度冗余的 Phase 数量，避免只用 1-2 个粗糙的大段。`;

    prompt += `
## 任务要求
分析上述分镜信息，生成Shot Timeline规划。这个Timeline将用于Sora视频生成prompt中，帮助AI理解镜头在时间轴上的完整视觉演变（包括动作、镜头运动、光线、特效等）。${phaseSuggestion}

要求：
1. 识别动作的关键转折点（如"开始推门"、"门半开"、"门完全打开"），将这些转折点作为Phase的边界
2. 根据动作复杂度决定Phase数量（最多9个Phase，优先使用较多的Phase以获得更细致的表现）：
   - 简单动作：1-2个Phase
   - 中等动作：3-6个Phase
   - 复杂动作：5-7个Phase
   - 极复杂动作：7-9个Phase（不超过9个）
3. 每个Phase的时间长度可以是0.5秒、1秒、2秒等任意值，取决于动作节奏：
   - 快速动作：0.5-1秒每个Phase
   - 正常动作：1-3秒每个Phase
   - 缓慢动作：3-5秒每个Phase
4. **时间格式**（参考文档示例）：
   - 可以使用整数秒格式：\`0-7秒\`、\`7-15秒\`
   - 或精确小数格式：\`0.00–2.40\`、\`2.40–4.00\`
   - 每个Phase包含：起始时间、结束时间、景别、动作、镜头运动等信息
5. **每个Phase需要包含**（完整视觉和叙事元素，必须丰富、细腻、有节奏、有变化）：
   - 起始时间点和结束时间点
   - **画面描述**（Scene Description）：该Phase的详细视觉画面描述（包含场景、角色状态、环境等视觉元素，要具体、生动，避免泛泛而谈）
   - **详细动作描述**（Action）：该时间段内的具体动作和表演（要描述动作的细节、节奏、强度变化，如"缓慢推门"、"快速转身"、"停顿片刻"等）
   - **对白**（Dialogue）：该时间段内的角色对白（如果有，格式：'角色名：台词'）
   - **旁白**（Narration）：该时间段内的旁白文本（如果有）
   - **综合视觉描述**（Description）：包含动作、镜头运动、焦点、光线、氛围等的综合描述，要体现：
     * 镜头运动的具体方式（如"缓慢推进"、"平稳摇动"、"快速拉远"）
     * 景深和焦点变化（如"浅景深聚焦角色"、"深景深展现全景"）
     * 光线的具体描述（如"晨光从门缝透入"、"夕阳洒在脸上"、"阴影逐渐拉长"）
     * 氛围和情绪（如"营造期待氛围"、"紧张感逐渐增强"、"情绪从紧张转为放松"）
   - 镜头技术参数（Camera：焦距、运动方式，可从cameraMotion/cameraType推断）
   - Phase的目的说明（Purpose）
6. **每个Phase代表一个完整的时间段**，从起始时间点到结束时间点
7. **Phase之间的变化和对比**：
   - 每个Phase要与前一个Phase有明显的变化（动作变化、情绪变化、镜头变化、光线变化等）
   - 避免相邻Phase的描述过于相似或重复
   - 强调视觉和情绪的演变过程，体现时间轴上的动态变化`;

    if (previousPanelContext) {
        prompt += `
7. 考虑与上一个分镜的连贯性：
   - 动作是否连续
   - 情绪/氛围的过渡需求
   - 镜头运动的连贯性
   - 转场类型的影响`;
    }

    prompt += `
## 输出格式
返回JSON格式，不包含任何额外解释文本，只返回JSON内容：
{
  "phaseCount": 数字,
  "phases": [
    {
      "startTime": 绝对秒数（支持小数，如0.00）,
      "endTime": 绝对秒数（支持小数，如2.40）,
      "label": "Phase标题（必须中文，格式：C0N - 描述性名称，例如 'C01 - 角色登场'、'C02 - 推门'，N从1开始编号，保持两位数字）",
      "sceneDescription": "该Phase的画面描述（包含场景、角色状态、环境等视觉元素，必须中文，要具体、生动，避免泛泛而谈，例如：'角色站在门口，手放在门把手上，准备推门。晨光从门缝中透入，在地板上投下细长的光影。'）",
      "action": "该Phase的详细动作描述（该时间段内的具体动作和表演，必须中文，要描述动作的细节、节奏、强度变化，例如：'角色缓慢抬起手，手指轻触门把手，停顿片刻后，开始缓缓推动。'）",
      "dialogue": "该Phase的对白（如果有，格式：'角色名：台词'，如'小舞：荣荣，我们可以一起玩吗？'）",
      "narration": "该Phase的旁白（如果有，如'阳光明媚的午后，两个女孩在草地上相遇'）",
      "description": "该Phase的综合视觉描述（包含动作、镜头运动、焦点、光线、氛围等，参考专业分镜脚本格式，必须中文，要丰富、细腻、有节奏感，例如：'镜头缓慢推进，浅景深聚焦在角色手上。晨光从门缝透入，营造期待氛围。角色动作缓慢而坚定，情绪从犹豫转为决心。'）",
      "cameraInfo": "镜头技术参数（尽量中文描述，保留必要技术术语，如'35mm, 缓慢推镜头'或'50mm, 固定镜头'，可从cameraMotion/cameraType推断）",
      "purpose": "该Phase的目的说明（必须中文，如'确立场景氛围'或'展示角色情绪变化'）"
    }
  ],
  "reasoning": "简要说明为什么这样规划timeline（1-2句话，必须中文）"
}`;

    return prompt;
}


