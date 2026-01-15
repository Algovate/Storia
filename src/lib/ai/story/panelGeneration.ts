import { buildContentArray } from "../../geminiConfig";
import { unifiedAI as genAI } from "../unifiedClient";
import { getEffectiveModel } from "@/lib/config/server";
import { logger } from "@/lib/logger";
import { parseJsonFromText } from "../jsonUtils";
import { DEFAULT_TEXT_SAFETY_SETTINGS } from "../safetySettings";
import { sanitizeContent } from "../contentSanitizer";
import type { AnalyzedCharacter, AnalyzedScene, AnalyzedPanel } from "./types";
import { getRepresentationTypeLabel, type RepresentationType } from "@/lib/style/profiles";
import type { EpisodeSanitizationConfig, SeriesSanitizationConfig } from "@/types/episode";

export interface GeneratePanelsOptions {
    characters: AnalyzedCharacter[]; // REQUIRED: Strong dependency
    stylePreset?: string;    // Visual style (informational for prompt tone)
    representationType?: RepresentationType;
    narrationPreference?: "auto" | "low" | "none";
    targetDuration?: number; // Total episode target duration, used to estimate panel count per scene
    sceneCount?: number; // Total scenes in episode, to allocate panel budget
    scriptText?: string;
    scriptBeats?: { id: string; title: string; summary: string; cameraHint?: string; reference?: string; }[];
    scriptDetailLevel?: string;
    sanitizationConfig?: {
        episode?: EpisodeSanitizationConfig | null;
        series?: SeriesSanitizationConfig | null;
    };
}

function buildNarrationInstruction(preference: "auto" | "low" | "none"): string {
    if (preference === "none") {
        return "旁白控制：不生成 narration 字段，全部用 dialogue 推进剧情。";
    }
    if (preference === "low") {
        return "旁白控制：尽量少用 narration，旁白分镜不超过总数的 20%，优先用 dialogue。";
    }
    return "旁白控制：保持对话与旁白平衡，按剧情需要分配。";
}

export async function generatePanelsForScene(
    scene: AnalyzedScene,
    options: GeneratePanelsOptions
): Promise<AnalyzedPanel[]> {
    const characters = options.characters || [];
    const representationLabel = options.representationType
        ? getRepresentationTypeLabel(options.representationType)
        : "通用";
    const narrationInstruction = buildNarrationInstruction(options.narrationPreference || "auto");

    // Panel budget estimation
    let quantityInstruction = "场景内的分镜数量应适中（通常 3-6 个），足以讲清楚该场景的情节。";

    // If targetDuration is provided, try to guide the pace (e.g. ~6-8s per shot)
    if (options.targetDuration && options.sceneCount && options.sceneCount > 0) {
        // Average duration allocated per scene
        const avgSceneTime = options.targetDuration / options.sceneCount;

        // Target ~7s per shot for a more cinematic, less rushed feel
        // If it's a very short scene (e.g. < 10s), still ensure at least 1-2 shots
        const targetShots = Math.max(2, Math.round(avgSceneTime / 7));

        // Give a range to allow creative flexibility
        // e.g. target 4 -> range 3-5
        const minShots = Math.max(1, targetShots - 1);
        const maxShots = targetShots + 1;

        quantityInstruction = `本场景建议设计 ${minShots} - ${maxShots} 个分镜（基于总时长和场景数估算的节奏）。请尽量控制数量在此范围内。`;

        logger.info(`[generatePanelsForScene] Target pacing: ${options.targetDuration}s / ${options.sceneCount} scenes = ${avgSceneTime.toFixed(1)}s/scene. Suggesting ${minShots}-${maxShots} shots.`);
    }

    // Build character context
    let characterContext = "";
    if (characters.length > 0) {
        const charList = characters.map(c =>
            `- **${c.name}**: ${c.description} (外貌: ${c.appearance})`
        ).join('\n');
        characterContext = `
    **【可用角色列表】**：
    ${charList}
    
    **重要约束**：
    1. \`charactersOnScreen\` 字段必须严格使用上述列表中的名字。
    2. 如果画面中出现了列表外的“路人”，请不要将其列入 \`charactersOnScreen\`，除非他们有重要戏份。
    3. Action 描述中涉及角色动作时，请确保符合其性格特征。`;
    }

    let scriptContext = "";
    if (options.scriptBeats && options.scriptBeats.length > 0) {
        const beatSummary = options.scriptBeats.map(b =>
            `- [${b.id}] ${b.title} (${b.summary}) ${b.cameraHint ? `[镜头建议: ${b.cameraHint}]` : ''}`
        ).join('\n');
        scriptContext = `
        **【参考剧本 Beats】**：
        以下是剧本节拍，请重点参考这些 Beats 中的视觉描述和镜头建议来设计分镜：
        ${beatSummary}
        
        **要求**：
        - 如果 Beat 中有明确的 cameraHint，请尽量采纳。
        - 分镜应覆盖这些 Beats 的关键内容。`;
    } else if (options.scriptText) {
        scriptContext = `
        **【参考原剧本】**：
        ${options.scriptText.slice(0, 1000)}...
        `;
    }

    const prompt = `你是一个专业的视觉分镜师。请根据给定的场景信息和角色列表，为该场景设计一系列具体的视觉分镜（Panels）。
  
  场景信息：
  - 名称：${scene.name}
  - 描述：${scene.description}
  - 氛围：${scene.mood}
  - 地点：${scene.setting}
  - 作用：${scene.sceneReason || '未知'}

  表现类型：${representationLabel}
  ${characterContext}
  ${scriptContext}

  请以 JSON 格式输出，格式如下：
  {
    "panels": [
      {
        "action": "极度详细的视觉画面描述。不要只写‘两人聊天’，要写‘A神情紧张地看着B，手指不自觉地敲击桌面，B则靠在椅背上冷笑’。包含对光影、微表情、肢体语言的描写。",
        "emotion": "角色情绪",
        "cameraType": "景别（close-up/medium-close/medium/medium-wide/wide）",
        "cameraAngle": "机位角度（eye-level/high-angle/low-angle/dutch/bird-eye/worm-eye）",
        "shotReason": "该分镜的叙事/视觉理由",
        "dialogue": "角色台词（可选，格式：'角色名：台词'）",
        "narration": "旁白文本（可选）",
        "charactersOnScreen": ["角色名1", "角色名2"],
        "promptConstraints": {
          "positive": "关键词1, 关键词2",
          "negative": "关键词3, 关键词4"
        }
      }
    ]
  }

  **分镜设计要求**：
  1. 保持叙事连贯性，Action 必须具象化，可直接用于画面生成。
  2. **Action 纯净性**：Action 字段只能描述画面、动作和神态。**绝对禁止**将 dialogue 或 narration 的具体文本内容抄写到 action 中。
  3. 区分对话和旁白：dialogue 和 narration 互斥。
  4. ${narrationInstruction}
  5. 确保 \`charactersOnScreen\` 是【可用角色列表】的子集。
  6. ${quantityInstruction}
  7. **长镜头策略**：既然我们支持 Shot Timeline 技术，对于同一场景内连续发生的动作（如人物走位、动作演变），**请尽量合并为一个长镜头分镜**，利用单一镜头的内部演变来表达，而不要频繁切分镜。只有在必须切换景别（如从全景切特写）或时间跳跃时才分镜。
  8. 只输出 JSON，不要其他解释。`;

    const contents = buildContentArray(prompt);

    try {
        const response = await genAI.models.generateContent({
            model: getEffectiveModel("story_parse", "text"),
            contents,
            config: {
                responseMimeType: "application/json",
                safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
            },
        });

        const text = response.text || "";
        if (!text.trim()) {
            throw new Error("Empty response from AI");
        }

        const parsed = parseJsonFromText(text) as { panels: AnalyzedPanel[] };
        return parsed.panels || [];

    } catch (error) {
        const err = error as Error;
        if (err.message?.includes("PROHIBITED_CONTENT") || err.message?.includes("Empty response")) {
            // Simple retry logic similar to others
            // Check if sanitization is enabled
            const { getEffectiveSanitizationConfig } = await import("../contentSanitizer");
            const effectiveSanitizeConfig = getEffectiveSanitizationConfig(
                options.sanitizationConfig?.episode,
                options.sanitizationConfig?.series
            );
            const { enabled: sanitizeEnabled } = effectiveSanitizeConfig;

            if (!sanitizeEnabled) {
                logger.warn("[generatePanelsForScene] Content blocked but sanitization is disabled, cannot retry");
                throw error;
            }

            logger.warn("[generatePanelsForScene] Content blocked. Retrying with sanitized inputs...");
            try {
                // We sanitize the scene description as it's the main dynamic input
                const sanitizedDesc = await sanitizeContent(
                    scene.description,
                    options.sanitizationConfig?.episode,
                    options.sanitizationConfig?.series
                );
                const sanitizedPrompt = prompt.replace(scene.description, sanitizedDesc);
                const retryContents = buildContentArray(sanitizedPrompt);
                const retryResponse = await genAI.models.generateContent({
                    model: getEffectiveModel("story_parse", "text"),
                    contents: retryContents,
                    config: { responseMimeType: "application/json", safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS },
                });
                const retryText = retryResponse.text || "";
                if (!retryText.trim()) throw new Error("Empty response after sanitization");
                const parsedRetry = parseJsonFromText(retryText) as { panels: AnalyzedPanel[] };
                return parsedRetry.panels || [];
            } catch (retryErr) {
                logger.error("[generatePanelsForScene] Retry failed:", retryErr as Error);
                throw error;
            }
        }
        throw error;
    }
}
