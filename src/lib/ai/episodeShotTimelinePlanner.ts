/**
 * Episode Shot Timeline Planner
 * AI-driven generation of Shot Timelines for ALL panels in an episode with a single LLM call
 */

import { getEffectiveModel, getModelOrDefault } from "@/lib/config/server";
import { unifiedAI } from "./unifiedClient";
import { parseAIResponse } from "./aiResponseParser";
import { getTemplate, buildPrompt } from "./story/templateUtils";
import { formatShotTimeline } from "@/lib/video/shotTimelineFormatter";
import { normalizePhase } from "@/lib/video/utils/phaseNormalizer";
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

    cameraMotion?: string | null;
    cameraType?: string | null;
    cameraAngle?: string | null;
    rhythmTag?: string | null;
    /** 首帧静态画面描述，用于对齐 Phase 1 初始状态 */
    startFrameDescription?: string | null;
    duration: number;
    items?: string[];
    /** Action Semantic Analysis Result (JSON string) */
    actionSemantic?: string | null;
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
    const modelName = getModelOrDefault(input.model, "shot_timeline_analysis");
    const prompt = await buildEpisodeTimelinePrompt(input);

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
            const formattedTimeline = formatShotTimeline(normalizedPhases);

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

async function buildEpisodeTimelinePrompt(input: EpisodeShotTimelineInput): Promise<string> {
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
    } = input;

    const template = await getTemplate('episodeShotTimelinePlanner');

    // Build series context section
    let seriesContext = "";
    if (seriesName || seriesGenre) {
        seriesContext = `
## 系列信息
${seriesName ? `- 系列名称：${seriesName}` : ''}
${seriesGenre ? `- 系列背景：${seriesGenre}` : ''}
`;
    }

    // Build episode info section
    const episodeInfo = `- 剧集名称：${episodeName}
${episodeDescription ? `- 剧集描述：${episodeDescription}` : ''}
${toneGuideline ? `- 调性指南：${toneGuideline}` : ''}
${cinematicStyle ? `- 电影风格：${cinematicStyle}` : ''}
- 分镜总数：${panels.length}`;

    // Build characters section
    let charactersSection = "";
    if (characters && characters.length > 0) {
        let charList = `
## 角色列表 (Visual & Personality Context)
`;
        for (const char of characters) {
            charList += `- **${char.name}**${char.role ? ` (${char.role})` : ''}\n`;
            if (char.gender || char.ageRange) charList += `  - 基本特征：${char.gender || ''} ${char.ageRange || ''}\n`;
            if (char.appearance) charList += `  - 外貌特征：${char.appearance}\n`;
            if (char.clothing) charList += `  - 服装风格：${char.clothing}\n`;
            if (char.personality) charList += `  - 性格特征：${char.personality}\n`;
            if (char.emotionArc) charList += `  - 情绪弧线：${char.emotionArc}\n`;
        }
        charactersSection = charList;
    }

    // Build full story section
    let fullStorySection = "";
    if (fullStory) {
        fullStorySection = `
## 完整剧本
${fullStory}
`;
    }

    // Build panels list
    let panelsList = "";
    for (const panel of panels) {
        // Parse actionSemantic if available
        let actionSemanticInfo = "";
        if (panel.actionSemantic) {
            try {
                const semantic = JSON.parse(panel.actionSemantic);
                actionSemanticInfo = `
- **动作语义分析**:
  - 类型: ${semantic.category || '未指定'}
  - 阶段: ${semantic.phase || '未指定'}
  - 强度: ${semantic.intensity || '未指定'}
  - 建议运镜: ${semantic.camera || '未指定'}
  - 特效建议: ${semantic.fx_profile || '未指定'}`;
            } catch (e) {
                // Ignore parse errors
            }
        }

        panelsList += `
### 分镜 ${panel.order}
- 动作描述：${panel.action}
- 场景描述：${panel.sceneDescription || '未指定'}
- 首帧画面描述（用于对齐 Phase 1 初始状态）：${panel.startFrameDescription || '未指定'}
${panel.items && panel.items.length > 0 ? `- 关键道具：${panel.items.join(', ')}` : ''}
- 情绪/气氛：${panel.emotion || '未指定'}
- 镜头运动：${panel.cameraMotion || '未指定'}
- 景别：${panel.cameraType || '未指定'}
${panel.cameraAngle ? `- 机位角度：${panel.cameraAngle}` : ''}
${panel.rhythmTag ? `- 节奏标签：${panel.rhythmTag}` : ''}
- 对白：${panel.dialogue || '无'}
${actionSemanticInfo}

- 建议时长：${panel.duration} 秒 (可按需调整)
`;
    }

    const prompt = buildPrompt(template, {
        seriesContext: seriesContext,
        episodeInfo: episodeInfo,
        charactersSection: charactersSection,
        fullStorySection: fullStorySection,
        panelsList: panelsList
    });

    return prompt;
}

