/**
 * Shot Timeline Planner
 * AI-driven generation of Shot Timeline plans for panels
 */

import { getEffectiveModel } from "@/lib/config/server";
import { unifiedAI } from "./unifiedClient";
import { parseAIResponse } from "./aiResponseParser";
import type { ShotTimelinePlan, ShotTimelinePhase } from "@/types/keyframes";

export interface ShotTimelineInput {
    action: string;
    sceneDescription?: string | null;
    emotion?: string | null;
    mood?: string | null;
    cameraMotion?: string | null;
    cameraType?: string | null;
    focalLength?: string | null;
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
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return {
            prompt,
            model: modelName,
            config: {
                temperature: 0.85,
                responseMimeType: "application/json",
            },
            inputs: input,
        } as any;
    }

    try {
        const response = await unifiedAI.models.generateContent({
            model: modelName,
            contents: [{ parts: [{ text: prompt }] }],
            config: {
                temperature: 0.85,
                responseMimeType: "application/json",
            }
        });

        const text = response.text || "";
        const parsed = parseAIResponse<ShotTimelinePlan>(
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
        dialogue,
        narration,
        duration,
        visualEnrichment,
        previousPanelContext,
    } = input;

    let prompt = `你是一位专业的AI视频镜头时间轴规划专家，拥有10年的动态漫画制作经验。现在你需要为一个分镜生成Shot Timeline（镜头时间轴），总时长是${duration}秒，用于控制单个Sora视频clip内部的完整视觉演变（包括动作、镜头运动、光线、特效等）。为了获得更细致、专业的视觉叙事，请优先使用较多的 Phase，将关键动作、情绪变化和镜头运动拆分得更精细。

## 分镜信息
- 动作描述：${action}
- 场景描述：${sceneDescription || '未指定'}
- 情绪/气氛：${emotion || '未指定'} / ${mood || '未指定'}
- 镜头运动：${cameraMotion || '未指定'}
- 景别：${cameraType || '未指定'}
- 焦距：${focalLength || '未指定'}
- 对白：${dialogue || '无'}
- 旁白：${narration || '无'}
- 视觉增强信息：${visualEnrichment ? JSON.stringify(visualEnrichment) : '无'}`;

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
5. **每个Phase需要包含**（完整视觉和叙事元素）：
   - 起始时间点和结束时间点
   - **画面描述**（Scene Description）：该Phase的详细视觉画面描述（包含动作、角色状态、环境等）
   - **详细动作描述**（Action）：该时间段内的具体动作和表演
   - **对白**（Dialogue）：该时间段内的角色对白（如果有，格式：'角色名：台词'）
   - **旁白**（Narration）：该时间段内的旁白文本（如果有）
   - 镜头技术参数（Camera：焦距、运动方式，可从cameraMotion/cameraType推断）
   - 光线和氛围（Lighting：时间、色调、关键光源等）
   - 特效描述（VFX：如有需要，描述视觉特效）
   - Phase的目的说明（Purpose）
6. **每个Phase代表一个完整的时间段**，从起始时间点到结束时间点`;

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
      "sceneDescription": "该Phase的画面描述（包含场景、角色状态、环境等视觉元素，必须中文）",
      "action": "该Phase的详细动作描述（该时间段内的具体动作和表演，必须中文）",
      "dialogue": "该Phase的对白（如果有，格式：'角色名：台词'，如'小舞：荣荣，我们可以一起玩吗？'）",
      "narration": "该Phase的旁白（如果有，如'阳光明媚的午后，两个女孩在草地上相遇'）",
      "description": "该Phase的综合视觉描述（包含动作、镜头运动、焦点、光线、氛围等，参考专业分镜脚本格式，可由sceneDescription和action组合生成，必须中文）",
      "cameraInfo": "镜头技术参数（尽量中文描述，保留必要技术术语，如'35mm, 缓慢推镜头'或'50mm, 固定镜头'，可从cameraMotion/cameraType推断）",
      "purpose": "该Phase的目的说明（必须中文，如'确立场景氛围'或'展示角色情绪'）"
    }
  ],
  "reasoning": "简要说明为什么这样规划timeline（1-2句话，必须中文）"
}`;

    return prompt;
}

/**
 * Normalize a phase to ensure all required fields are present
 */
function normalizePhase(
    phase: Partial<ShotTimelinePhase>,
    index: number,
    duration: number,
    totalPhases: number
): ShotTimelinePhase {
    const phaseNumber = index + 1;
    const startTime = typeof phase.startTime === "number" ? phase.startTime : (index * duration) / totalPhases;
    const endTime = typeof phase.endTime === "number"
        ? phase.endTime
        : (index + 1) * duration / totalPhases;

    return {
        startTime: Number(startTime.toFixed(2)),
        endTime: Number(Math.min(endTime, duration).toFixed(2)),
        label: phase.label || `C${String(phaseNumber).padStart(2, '0')}`,
        sceneDescription: phase.sceneDescription || phase.description || "",
        action: phase.action || "",
        dialogue: phase.dialogue || null,
        narration: phase.narration || null,
        description: phase.description || `${phase.sceneDescription || ""} ${phase.action || ""}`.trim(),
        cameraInfo: phase.cameraInfo || "35mm, 固定镜头",
        purpose: phase.purpose || getDefaultPurpose(index, totalPhases),
    };
}

/**
 * Get default purpose for a phase
 */
function getDefaultPurpose(index: number, total: number): string {
    if (index === 0) {
        return "确立场景和基调";
    } else if (index === total - 1) {
        return "完成动作序列";
    } else {
        return "展示关键过渡时刻";
    }
}

/**
 * Create a fallback plan when AI generation fails
 */
function createFallbackPlan(input: ShotTimelineInput): ShotTimelinePlan {
    const duration = input.duration;
    const midPoint = duration / 2;

    return {
        phaseCount: 2,
        phases: [
            {
                startTime: 0,
                endTime: Number(midPoint.toFixed(2)),
                label: "C01 - 开场",
                sceneDescription: input.sceneDescription || input.action,
                action: input.action,
                dialogue: input.dialogue || null,
                narration: input.narration || null,
                description: input.action,
                cameraInfo: input.cameraMotion ? `${input.focalLength || "35mm"}, ${translateCameraMotion(input.cameraMotion)}` : "35mm, 固定镜头",
                purpose: "确立场景和基调",
            },
            {
                startTime: Number(midPoint.toFixed(2)),
                endTime: Number(duration.toFixed(2)),
                label: "C02 - 动作延续",
                sceneDescription: input.sceneDescription || input.action,
                action: input.action,
                dialogue: null,
                narration: null,
                description: input.action,
                cameraInfo: input.cameraMotion ? `${input.focalLength || "35mm"}, ${translateCameraMotion(input.cameraMotion)}` : "35mm, 固定镜头",
                purpose: "完成动作序列",
            },
        ],
        reasoning: "Fallback plan: simple two-phase timeline",
    };
}

function translateCameraMotion(motion: string): string {
    const map: Record<string, string> = {
        "static": "固定",
        "pan": "摇摄",
        "tilt": "倾斜",
        "zoom in": "推镜头",
        "zoom out": "拉镜头",
        "dolly": "移动摄影",
        "truck": "平移",
        "pedestal": "升降",
    };
    return map[motion.toLowerCase()] || motion;
}
