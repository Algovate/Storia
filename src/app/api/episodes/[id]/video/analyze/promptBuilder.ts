/**
 * Prompt Builder - Constructs AI prompts for video analysis
 */

import type { PanelAnalysisResult } from "./types";
import { getVideoModelCapabilities, type VideoModelCapabilities } from "@/lib/modelCapabilities";
import { EPISODE_DEFAULTS } from "@/lib/schemas/episodeSchemas";

/**
 * Build a panel prompt section for AI
 */
export function buildPanelPromptSection(
    result: PanelAnalysisResult,
    durationBudgetByPanelId?: Record<string, number>
): string {
    const { panel, visualVideoResult, visualAudioResult, dialogueAnalysisResult, visualEnrichment } = result;
    const p = panel;
    const budgetDuration = durationBudgetByPanelId?.[p.id];

    const actionSemantic = p.actionSemantic ? (() => {
        try {
            return JSON.parse(p.actionSemantic);
        } catch {
            return null;
        }
    })() : null;
    const keyframes = Array.isArray(p.keyframes) ? p.keyframes : [];
    const keyframeText = keyframes.length > 0
        ? keyframes
            .map(kf => {
                const ratio = typeof kf.timeRatio === "number" ? `${Math.round(kf.timeRatio * 100)}%` : "";
                const time = typeof kf.timeSec === "number" ? `${kf.timeSec}s` : "";
                return [ratio, time].filter(Boolean).join(" ");
            })
            .join(", ")
        : "无";

    let promptSection = `
### 分镜 ${p.order}
- **动作**: ${p.action}
- **情绪**: ${p.emotion || "未指定"}
- **对话**: ${p.dialogue || "无"}
- **镜头类型**: ${p.cameraType || "未指定"}
- **机位角度**: ${p.cameraAngle || "未指定"}
- **节奏标签**: ${p.rhythmTag || "未指定"}
- **时长预算**: ${budgetDuration !== undefined ? `${budgetDuration}s` : "无"}
- **时长锁定**: ${p.durationLocked ? "是" : "否"}
- **场景氛围**: ${p.sceneMood || "未指定"}
- **场景地点**: ${p.sceneSetting || "未指定"}
- **动作语义**: ${actionSemantic ? `强度=${actionSemantic.intensity}, 类别=${actionSemantic.category}, 阶段=${actionSemantic.phase}` : "未分析"}
- **关键帧序列**: ${keyframeText}
- **前一帧**: ${p.prevPanel ? `动作="${p.prevPanel.action}", 情绪=${p.prevPanel.emotion || "无"}, 镜头=${p.prevPanel.cameraMotion || "无"}, 转场=${p.prevPanel.transitionType || "无"}` : "无（第一帧）"}
- **后一帧**: ${p.nextPanel ? `动作="${p.nextPanel.action}", 情绪=${p.nextPanel.emotion || "无"}` : "无（最后一帧）"}
- **当前配置**: ${p.currentConfig ? `时长=${p.currentConfig.duration || "无"}s, 镜头=${p.currentConfig.cameraMotion || "无"}, 角度=${p.currentConfig.cameraAngle || "无"}, 转场=${p.currentConfig.transitionType || "无"}, 节奏=${p.currentConfig.rhythmTag || "无"}` : "无"}
- **声音设计**: ${p.soundDesignSpec ? "已配置" : "未配置"}
- **场景开头**: ${p.isSceneStart ? "是" : "否"}
- **场景结尾**: ${p.isSceneEnd ? "是" : "否"}`;

    // Panel enrichment (text-based expansion)
    if (visualEnrichment) {
        const sfxList = visualEnrichment.audio?.sfx
            ?.map(sfx => `${sfx.type}${typeof sfx.triggerTime === "number" ? `@${sfx.triggerTime}s` : ""}${sfx.intensity ? `(${sfx.intensity})` : ""}`)
            .join(", ");
        const durationHint = visualEnrichment.durationHint;
        const durationText = durationHint
            ? `${durationHint.min ? `${durationHint.min}s` : ""}${durationHint.max ? `-${durationHint.max}s` : ""}${durationHint.reason ? ` (${durationHint.reason})` : ""}`
            : "无";
        promptSection += `
- **分镜扩写**: ${visualEnrichment.reasoning || "无"}
  - 景别/机位: ${visualEnrichment.shot?.size || visualEnrichment.shot?.type || "未指定"}, 角度=${visualEnrichment.shot?.angle || "未指定"}
  - 镜头运动: ${visualEnrichment.camera?.motion || "未指定"}, 节奏提示=${visualEnrichment.camera?.rhythmTagHint ?? "无"}
  - 场景层次: 前景=${visualEnrichment.staging?.foreground || "无"}, 中景=${visualEnrichment.staging?.midground || "无"}, 背景=${visualEnrichment.staging?.background || "无"}
  - 光效: ${visualEnrichment.lighting?.tone || visualEnrichment.lighting?.time || "未指定"}
  - 音频提示: BGM=${visualEnrichment.audio?.bgmMoodHint || "无"}, SFX=${sfxList || "无"}, 氛围=${visualEnrichment.audio?.ambience || "无"}
  - 时长提示: ${durationText}
  - 转场/风格: ${visualEnrichment.transition?.type || "未指定"} | ${visualEnrichment.style?.tags || "无"}`;
    }

    // Add visual analysis results if available
    if (visualVideoResult && visualVideoResult.confidence > 0.5) {
        promptSection += `
- **视觉分析（视频参数）**: ${visualVideoResult.reasoning}
  - 推荐镜头: ${visualVideoResult.cameraMotion || "未推荐"}
  - 推荐角度: ${visualVideoResult.cameraAngle || "未推荐"}
  - 推荐时长: ${visualVideoResult.duration ? `${visualVideoResult.duration}s` : "未推荐"}
  - 推荐节奏: ${visualVideoResult.rhythmTag || "未推荐"}
  - 置信度: ${(visualVideoResult.confidence * 100).toFixed(0)}%`;
    }

    if (visualAudioResult && visualAudioResult.confidence > 0.5) {
        promptSection += `
- **视觉分析（音频参数）**: ${visualAudioResult.reasoning}
  - 推荐BGM情绪: ${visualAudioResult.bgmMood || "未推荐"}
  - 推荐音效: ${visualAudioResult.soundEffects?.map((sfx: { type: string; triggerTime: number }) => `${sfx.type}@${sfx.triggerTime}s`).join(", ") || "无"}
  - 置信度: ${(visualAudioResult.confidence * 100).toFixed(0)}%`;
    }

    // Add dialogue analysis results if available
    if (dialogueAnalysisResult && (dialogueAnalysisResult as { confidence?: number }).confidence !== undefined &&
        ((dialogueAnalysisResult as { confidence?: number }).confidence ?? 0) > 0.5) {
        const dr = dialogueAnalysisResult as {
            reasoning?: string;
            timbre?: string;
            speed?: string;
            emotionVariation?: boolean;
            speechHabits?: string;
            confidence?: number;
        };
        promptSection += `
- **对话分析（语音参数）**: ${dr.reasoning || "无"}
  - 推荐音色: ${dr.timbre || "未推荐"}
  - 推荐语速: ${dr.speed || "未推荐"}
  - 情绪变化: ${dr.emotionVariation !== null ? (dr.emotionVariation ? "是" : "否") : "未推荐"}
  - 说话习惯: ${dr.speechHabits || "未推荐"}
  - 置信度: ${((dr.confidence ?? 0) * 100).toFixed(0)}%`;
    }

    return promptSection;
}

/**
 * Build duration context section for AI prompt based on episode target duration
 */
export function buildDurationContext(
    targetDuration: number,
    panelCount: number,
    bufferSeconds: number = 2,
    hasBudget: boolean = false,
    modelCaps?: VideoModelCapabilities | null
): string {
    const minutes = Math.round(targetDuration / 60);
    const avgDuration = Math.round(targetDuration / panelCount);
    const modelContext = modelCaps
        ? `\n- **模型单段时长范围**: ${modelCaps.minDuration}-${modelCaps.maxDuration} 秒${modelCaps.supportedDurations?.length ? `（可选值：${modelCaps.supportedDurations.join(", ")}秒）` : ""}`
        : "";

    let longShotGuidance = "";
    if (targetDuration >= 300) {
        longShotGuidance = `
- **强烈建议使用长分镜**：至少 30% 的分镜应为 30-90 秒
- 含关键帧序列的分镜建议 30-60 秒
- 环境/建立镜头建议 45-90 秒`;
    } else if (targetDuration >= 180) {
        longShotGuidance = `
- **建议使用长分镜**：包含 2-3 个 30-60 秒的长镜头
- 含关键帧序列的分镜应使用 25-45 秒
- 情感/转场镜头可用 20-40 秒`;
    } else if (targetDuration >= 60) {
        longShotGuidance = `
- 可以在情感高潮处使用 15-30 秒长镜头
- 大部分分镜保持 8-15 秒`;
    } else {
        longShotGuidance = `
- 保持节奏紧凑，每镜 5-10 秒
- 仅在核心场景使用 12-15 秒`;
    }

    const budgetNotice = hasBudget
        ? `\n- **时长预算**: 已预分配，允许总误差 ±${bufferSeconds} 秒`
        : "";

    return `- **目标总时长**: ${targetDuration} 秒（约 ${minutes} 分钟）
- **当前分镜数**: ${panelCount} 格
- **建议平均时长**: ${avgDuration} 秒/镜
${longShotGuidance}
${budgetNotice}
${modelContext}

**重要**：分配时长时，确保所有分镜时长之和接近目标总时长 ${targetDuration} 秒。`;
}

/**
 * Build the complete analysis prompt for AI
 */
export function buildAnalysisPrompt(
    analysisResults: PanelAnalysisResult[],
    targetDuration: number = EPISODE_DEFAULTS.targetDuration,
    durationBudgetByPanelId?: Record<string, number>,
    bufferSeconds: number = 2,
    videoModel?: string | null
): string {
    const panelSections = analysisResults
        .map(result => buildPanelPromptSection(result, durationBudgetByPanelId))
        .join("\n");
    const panelCount = analysisResults.length;
    const modelCaps = videoModel ? getVideoModelCapabilities(videoModel) : null;
    const keyframeSupportNote = modelCaps?.supportsEndFrame
        ? "- 当前模型支持首尾帧约束，关键帧序列可用于锁定过渡节点。"
        : "- 当前模型不支持 end frame，关键帧仅可作为分段起始参考，请避免依赖首尾锁定。";
    const keyframeSuggestion = modelCaps?.supportsEndFrame
        ? "- **时长 ≥ 30秒且无关键帧序列的分镜，建议设置关键帧以增强视频连贯性**"
        : "- **时长 ≥ 30秒且无关键帧序列的分镜，建议降低时长或用节奏/运镜替代关键帧锁定**";

    // Build duration guidance based on target
    const durationContext = buildDurationContext(
        targetDuration,
        panelCount,
        bufferSeconds,
        !!durationBudgetByPanelId,
        modelCaps
    );

    return `你是一位专业的动态漫画视频导演。分析以下分镜序列，为每个分镜提供智能视频配置建议。

## 项目时长规划
${durationContext}

## 分析原则

1. **时长 (duration)** - 充分利用 2-120 秒范围:
   ${durationBudgetByPanelId ? "若已提供时长预算，请严格遵循预算值，不要自行调整。" : ""}
   
   **短时长（2-8秒）**:
   - 高强度动作（战斗、奔跑、爆炸）: 2-4秒
   - 快速对话交流: 3-5秒
   - 动作反应镜头: 2-3秒
   
   **中等时长（8-30秒）**:
   - 情绪对话（含停顿、思考）: 8-15秒
   - 角色独白/内心活动: 10-20秒
   - 重要情节转折: 12-25秒
   - 场景开头建立镜头 (isSceneStart=true): 10-20秒
   
   **长时长（30-120秒）- 主动使用以增强视觉效果**:
   - 关键帧序列 (keyframes>=1): **20-60秒**（确保关键帧之间有足够过渡）
   - 场景转换 + fade/dissolve 转场: 20-40秒
   - 情感高潮/情绪爆发场景: 15-30秒
   - 环境空镜/建立镜头 (wide + static): 30-90秒
   - 回忆/闪回蒙太奇: 40-90秒
   - 缓慢推进的悬疑/紧张场景: 30-60秒
   - 战斗序列（多动作连续）: 20-45秒
   
   **触发长时长的条件（满足任一即建议 30+ 秒）**:
   - 存在关键帧序列（keyframes>=1）
   - rhythmTag="slow" 或 "dramatic"
   - 场景氛围 (sceneMood) 为"回忆"、"悲伤"、"神秘"、"史诗"
   - 动作描述包含"缓慢"、"渐渐"、"慢慢"、"持续"
   - 情绪从一种状态过渡到另一种（如从悲伤到释然）

2. **镜头运动 (cameraMotion)**:
   - 根据动作方向选择：向前冲用 zoom_in，后退用 zoom_out
   - 根据动作类型：快速动作用 shake，静态用 static
   - 考虑 cameraType：close-up 多用 zoom_in/out，wide 多用 pan
   - **长镜头建议**：长时长分镜用 slow zoom_in/out 或 static 保持稳定

3. **转场效果 (transitionType)**:
   - 场景切换：用 fade 或 dissolve
   - 动作连贯：用 cut
   - 情绪过渡：用 fade
   - 时间跳跃：用 wipe
   - 考虑前一帧的 transitionType，保持连贯性
   - **fade/dissolve 转场时，建议增加时长 (15-30秒)**

4. **BGM 氛围 (bgmMood)**:
   - 根据场景 mood 和情绪选择
   - 考虑情绪变化：从紧张到平静用 calm，从平静到紧张用 tense
   - 战斗场景用 epic，悲伤场景用 sad
   - **长镜头 BGM**：需要足够时间展开旋律，建议 20+ 秒

5. **声音设计 (soundDesign)**:
   - **音效 (soundEffects)**: 根据动作类型推荐音效触发点
     - 战斗/冲击动作：impact, explosion（在动作发生时刻触发，约30-50%时长位置）
     - 移动动作：footstep, whoosh（在动作开始，约20%时长位置）
     - 开门/关门：door（在动作时刻，约40%时长位置）
     - 强度根据动作强度：高强度用 high，中等用 medium，轻微用 low
     - **长镜头音效**：可设置多个触发点，如环境音在 0s、30s、60s 重复
   - **BGM 规划 (bgm)**:
     - mood: 与 bgmMood 保持一致
     - bpmRange: 根据 mood 设置（tense: [120,140], epic: [100,120], calm: [60,80], sad: [50,70], mysterious: [70,90]）
     - entryPoint: 通常为 0（从开始）
     - climaxPoint: 根据动作高潮点设置（约60-70%时长位置）
     - fadeIn: 通常为 true（淡入）
     - fadeOut: 根据是否为场景结束决定（isSceneEnd=true 时设为 true）

6. **上下文连贯性**:
   - 考虑前一帧的 cameraMotion 和 transitionType
   - 避免突然的镜头切换（如从 shake 直接到 static）
   - 保持节奏感：快慢交替
   - **节奏规划**：每 3-5 个短镜头后插入 1 个长镜头以调节节奏

7. **场景关系**:
   - **场景开头 (isSceneStart=true)**: 建议使用 fade 或 dissolve 转场进入，BGM fadeIn=true，**时长 15-30 秒建立氛围**
   - **场景结尾 (isSceneEnd=true)**: 建议使用 fade 转场离开，BGM fadeOut=true，**时长 10-20 秒收尾**
   - **同场景内**: 使用 cut 保持流畅

8. **关键帧序列 (Keyframes)** - 强化同镜内连续性:
   - 存在关键帧序列时，建议使用 cut 保持连贯
   - 镜头运动在相邻关键帧间保持一致或渐变
   - 分镜时长应覆盖关键帧之间的过渡（建议 20-60 秒）
   - 适合展现连续动作、情绪渐变、环境变化
   ${keyframeSupportNote}

     - 时长 < 15 秒的快节奏镜头
     - 静态画面、对话镜头

## 分镜列表
${panelSections}

## 输出要求
返回 JSON 数组，每个元素对应一个分镜。格式：
[
  {
    "order": 1,
    "duration": 5,
    "cameraMotion": "zoom_in",
    "cameraAngle": "eye-level",
    "transitionType": "cut",
    "rhythmTag": "normal",
    "bgmMood": "tense",
    "soundDesign": {
      "soundEffects": [{ "type": "impact", "triggerTime": 1.5, "intensity": "high", "description": "..." }],
      "bgm": { "mood": "tense", "bpmRange": [120, 140], "entryPoint": 0, "climaxPoint": 3.0, "fadeIn": true, "fadeOut": false }
    },
    "useEndFrame": false,
    "reasoning": "..."
  }
]

重要提示：
- 确保转场效果与前一帧连贯
- 考虑整体节奏，避免所有分镜都用相同参数
- 综合考虑视觉分析和对话分析的结果
 ${keyframeSuggestion}
- 只返回 JSON，不要其他文字。`;
}
