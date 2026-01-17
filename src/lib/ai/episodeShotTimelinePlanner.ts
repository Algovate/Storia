/**
 * Episode Shot Timeline Planner
 * AI-driven generation of Shot Timelines for ALL panels in an episode with a single LLM call
 */

import { getEffectiveModel } from "@/lib/config/server";
import { unifiedAI } from "./unifiedClient";
import { parseAIResponse } from "./aiResponseParser";
import type { ShotTimelinePlan, ShotTimelinePhase } from "@/types/keyframes";

// =============================================================================
// Types
// =============================================================================

export interface PanelTimelineInput {
    id: string;
    order: number;
    action: string;
    sceneDescription?: string | null;
    emotion?: string | null;
    dialogue?: string | null;
    narration?: string | null;
    cameraMotion?: string | null;
    cameraType?: string | null;
    cameraAngle?: string | null;
    rhythmTag?: string | null;
    duration: number;
    items?: string[];
}

export interface CharacterInfo {
    name: string;
    role?: string | null;
    emotionArc?: string | null;
    appearance?: string | null;
    clothing?: string | null;
    personality?: string | null;
    ageRange?: string | null;
    gender?: string | null;
}

export interface EpisodeShotTimelineInput {
    episodeId: string;
    episodeName: string;
    panels: PanelTimelineInput[];
    // Episode context
    episodeDescription?: string | null;
    toneGuideline?: string | null;
    cinematicStyle?: string | null;
    // Series context
    seriesName?: string | null;
    seriesGenre?: string | null;
    // Story and characters
    fullStory?: string | null;
    scriptBeats?: string | null;  // Story beats/節奏點
    characters?: CharacterInfo[];
    dryRun?: boolean;
    model?: string;
}

export interface PanelTimelineResult {
    panelId: string;
    panelOrder: number;
    plan: ShotTimelinePlan;
    formattedTimeline: string;
}

export interface EpisodeShotTimelineResult {
    panels: PanelTimelineResult[];
    globalReasoning: string;
    debugPrompt?: string;
}

// Raw AI response structure
interface AIEpisodeShotTimelineResponse {
    globalReasoning: string;
    panels: Array<{
        panelOrder: number;
        phaseCount: number;
        phases: ShotTimelinePhase[];
        reasoning: string;
    }>;
}

// =============================================================================
// Main Function
// =============================================================================

/**
 * Generate Shot Timelines for all panels in an episode with a single LLM call
 */
export async function generateEpisodeShotTimelines(
    input: EpisodeShotTimelineInput
): Promise<EpisodeShotTimelineResult> {
    const modelName = input.model || getEffectiveModel("shot_timeline_analysis", "text");
    const prompt = buildEpisodeTimelinePrompt(input);

    if (input.dryRun) {
        console.log("[Dry Run] Generated Prompt preview:");
        console.log(prompt.substring(0, 500) + "...\n(truncated)");

        return {
            panels: [],
            globalReasoning: "[Dry Run] Prompt generated successfully",
            debugPrompt: prompt,
        };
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
        const parsed = parseAIResponse<AIEpisodeShotTimelineResponse>(
            text,
            { globalReasoning: "", panels: [] },
            (val): val is AIEpisodeShotTimelineResponse => {
                return (
                    typeof val === "object" &&
                    val !== null &&
                    typeof (val as AIEpisodeShotTimelineResponse).globalReasoning === "string" &&
                    Array.isArray((val as AIEpisodeShotTimelineResponse).panels)
                );
            }
        );

        // Map AI response to results, matching by panelOrder
        const panelResults: PanelTimelineResult[] = [];

        for (const aiPanel of parsed.panels) {
            const inputPanel = input.panels.find(p => p.order === aiPanel.panelOrder);
            if (!inputPanel) {
                console.warn(`[EpisodeShotTimeline] No matching panel for order ${aiPanel.panelOrder}`);
                continue;
            }

            // Normalize phases
            const normalizedPhases = aiPanel.phases.map((phase, index) =>
                normalizePhase(phase, index, inputPanel.duration, aiPanel.phases.length)
            );

            const plan: ShotTimelinePlan = {
                phaseCount: normalizedPhases.length,
                phases: normalizedPhases,
                reasoning: aiPanel.reasoning,
            };

            // Format timeline for Sora prompt
            const formattedTimeline = formatPhasesToTimeline(normalizedPhases);

            panelResults.push({
                panelId: inputPanel.id,
                panelOrder: inputPanel.order,
                plan,
                formattedTimeline,
            });
        }

        return {
            panels: panelResults,
            globalReasoning: parsed.globalReasoning,
        };

    } catch (error) {
        console.error("[EpisodeShotTimeline] Generation failed:", error);
        throw error;
    }
}

// =============================================================================
// Prompt Builder
// =============================================================================

function buildEpisodeTimelinePrompt(input: EpisodeShotTimelineInput): string {
    const {
        episodeName,
        panels,
        episodeDescription,
        toneGuideline,
        cinematicStyle,
        seriesName,
        seriesGenre,
        fullStory,
        characters,
        scriptBeats,
    } = input;

    let prompt = `你是一位专业的AI视频镜头时间轴规划专家，拥有10年的动态漫画制作经验。

## 任务
为以下剧集的**所有分镜**生成 Shot Timeline（镜头时间轴）。每个分镜的 Shot Timeline 用于控制该分镜对应的 Sora 视频 clip 内部的完整视觉演变。

**关键要求**：分镜之间的 Shot Timeline 需要考虑**叙事连贯性**，包括：
- 节奏的递进或对比
- 情绪的过渡和延续
- 镜头运动的承接
- 角色情绪弧线的表达
`;

    // Series context
    if (seriesName || seriesGenre) {
        prompt += `
## 系列信息
${seriesName ? `- 系列名称：${seriesName}` : ''}
${seriesGenre ? `- 系列背景：${seriesGenre}` : ''}
`;
    }

    // Episode context
    prompt += `
## 剧集信息
- 剧集名称：${episodeName}
${episodeDescription ? `- 剧集描述：${episodeDescription}` : ''}
${toneGuideline ? `- 调性指南：${toneGuideline}` : ''}
${cinematicStyle ? `- 电影风格：${cinematicStyle}` : ''}
- 分镜总数：${panels.length}
`;

    // Characters
    if (characters && characters.length > 0) {
        prompt += `
## 角色列表 (Visual & Personality Context)
`;
        for (const char of characters) {
            prompt += `- **${char.name}**${char.role ? ` (${char.role})` : ''}\n`;
            if (char.gender || char.ageRange) prompt += `  - 基本特征：${char.gender || ''} ${char.ageRange || ''}\n`;
            if (char.appearance) prompt += `  - 外貌特征：${char.appearance}\n`;
            if (char.clothing) prompt += `  - 服装风格：${char.clothing}\n`;
            if (char.personality) prompt += `  - 性格特征：${char.personality}\n`;
            if (char.emotionArc) prompt += `  - 情绪弧线：${char.emotionArc}\n`;
        }
    }

    // Script beats
    if (scriptBeats) {
        prompt += `
## 剧情节拍 (Script Beats)
${scriptBeats}
`;
    }

    // Full story
    if (fullStory) {
        prompt += `
## 完整剧本
${fullStory}
`;
    }

    // Panel list with enriched info
    prompt += `
## 分镜列表
`;

    for (const panel of panels) {
        prompt += `
### 分镜 ${panel.order}
- 动作描述：${panel.action}
- 场景描述：${panel.sceneDescription || '未指定'}
${panel.items && panel.items.length > 0 ? `- 关键道具：${panel.items.join(', ')}` : ''}
- 情绪/气氛：${panel.emotion || '未指定'}
- 镜头运动：${panel.cameraMotion || '未指定'}
- 景别：${panel.cameraType || '未指定'}
${panel.cameraAngle ? `- 机位角度：${panel.cameraAngle}` : ''}
${panel.rhythmTag ? `- 节奏标签：${panel.rhythmTag}` : ''}
- 对白：${panel.dialogue || '无'}
- 旁白：${panel.narration || '无'}
- 建议时长：${panel.duration} 秒 (可按需调整)
`;
    }

    prompt += `
## Phase 数量指南
根据分镜的动作复杂度和时长决定 Phase 数量（最多 9 个）：
- 简单动作（如静态画面）：2-3 个 Phase
- 中等动作（如单一动作序列）：4-5 个 Phase
- 复杂动作（如多个动作、情绪变化）：5-7 个 Phase
- 极复杂动作（如激烈战斗、多角色互动）：7-9 个 Phase
- 时长越长，Phase 数量应适当增加

**注意**：请根据每个分镜的实际内容调整 Phase 数量，避免所有分镜都使用相同数量的 Phase。

## 输出要求
为每个分镜生成 Shot Timeline，每个 Phase 需包含：
- startTime / endTime：时间范围（秒，支持小数）
- label：Phase 标识（格式：C01, C02...）
- sceneDescription：画面描述
- action：动作描述
- dialogue / narration：如有
- cameraInfo：镜头技术参数
- purpose：该 Phase 的目的

## 输出格式
返回 JSON，不包含额外解释：
{
  "globalReasoning": "全局规划说明（说明分镜间节奏和情绪的设计思路）",
  "panels": [
    {
      "panelOrder": 1,
      "phaseCount": 5,
      "phases": [
        {
          "startTime": 0,
          "endTime": 0.8,
          "label": "C01",
          "sceneDescription": "...",
          "action": "...",
          "dialogue": null,
          "narration": null,
          "description": "综合描述",
          "cameraInfo": "35mm, 固定镜头",
          "purpose": "确立场景"
        }
      ],
      "reasoning": "该分镜的规划说明"
    }
  ]
}`;

    return prompt;
}

// =============================================================================
// Helper Functions
// =============================================================================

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
        endTime: Number(endTime.toFixed(2)),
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

function getDefaultPurpose(index: number, total: number): string {
    if (index === 0) return "确立场景和基调";
    if (index === total - 1) return "完成动作序列";
    return "展示关键过渡时刻";
}

function formatPhasesToTimeline(phases: ShotTimelinePhase[]): string {
    const lines: string[] = [];

    for (const phase of phases) {
        const timeRange = `${phase.startTime.toFixed(2)}–${phase.endTime.toFixed(2)}`;
        const gridIndex = phases.indexOf(phase) + 1;
        const gridRef = `[C${String(gridIndex).padStart(2, '0')}]`;
        const cameraInfo = phase.cameraInfo || "35mm, static";

        lines.push(`${timeRange} — "${gridRef}" (${cameraInfo})`);

        const descriptionParts: string[] = [];
        if (phase.sceneDescription) descriptionParts.push(phase.sceneDescription);
        if (phase.action) descriptionParts.push(phase.action);
        if (phase.dialogue) descriptionParts.push(`Dialogue: ${phase.dialogue}`);
        if (phase.narration) descriptionParts.push(`Narration: ${phase.narration}`);

        const fullDescription = descriptionParts.join(". ");
        if (fullDescription) lines.push(fullDescription);
        lines.push("");
    }

    return lines.join("\n").trim();
}
