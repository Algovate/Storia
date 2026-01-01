/**
 * AI Analysis logic for Video Director
 */

import { getGeminiClient, MODEL_CONFIG } from "@/lib/geminiConfig";
import { analyzeImageForVideoParams, analyzeImageForAudioParams } from "@/lib/ai/visualParameterAnalysis";
import { analyzeDialogueForVoiceParams } from "@/lib/voiceParameterRecommendation";
import type { Character, Project, Panel } from "@/types/project";
import type { PanelAnalysisInput, PanelAnalysisResult, CharacterForAnalysis, VideoDirectorConfig } from "./types";
import { loadImageAsBase64 } from "@/lib/panelGeneration";
import { buildVideoDirectorConfig } from "@/lib/ai/configBuilder";
import { parseAIBatchConfigs, buildDefaultVideoConfig } from "@/lib/ai/videoConfigBuilder";

// Re-export parseAIBatchConfigs from videoConfigBuilder
export { parseAIBatchConfigs } from "@/lib/ai/videoConfigBuilder";

/**
 * Analyze a single panel for video and audio parameters
 */
export async function analyzePanel(
    panel: PanelAnalysisInput,
    scope: "audio" | "video" | "all",
    projectId: string
): Promise<PanelAnalysisResult> {
    // Visual video analysis
    const visualVideoResult = panel.imageData && (scope === "all" || scope === "video")
        ? await analyzeImageForVideoParams(panel.imageData, {
            action: panel.action,
            emotion: panel.emotion,
            dialogue: panel.dialogue,
            cameraType: panel.cameraType,
            sceneMood: panel.sceneMood,
            sceneSetting: panel.sceneSetting,
        }).catch(err => {
            console.error(`Visual video analysis failed for panel ${panel.id}:`, err);
            return null;
        })
        : null;

    // Visual audio analysis
    const visualAudioResult = panel.imageData && (scope === "all" || scope === "audio")
        ? await analyzeImageForAudioParams(panel.imageData, {
            action: panel.action,
            emotion: panel.emotion,
            dialogue: panel.dialogue,
            cameraType: panel.cameraType,
            sceneMood: panel.sceneMood,
            sceneSetting: panel.sceneSetting,
        }).catch(err => {
            console.error(`Visual audio analysis failed for panel ${panel.id}:`, err);
            return null;
        })
        : null;

    // Dialogue analysis for voice parameters
    let dialogueAnalysisResult = null;
    if (panel.dialogue && panel.characters && panel.characters.length > 0 && (scope === "all" || scope === "audio")) {
        const charForAnalysis = panel.characters[0];
        const character: Character = {
            id: charForAnalysis.id,
            projectId: projectId,
            name: charForAnalysis.name,
            description: null,
            appearance: "",
            clothing: "",
            colors: "",
            personality: charForAnalysis.personality,
            isMain: false,
            gender: charForAnalysis.gender,
            ageRange: charForAnalysis.ageRange,
            profession: charForAnalysis.profession,
            voiceId: charForAnalysis.voiceId,
            voiceConfig: charForAnalysis.voiceConfig ? (() => {
                try {
                    return JSON.parse(charForAnalysis.voiceConfig);
                } catch {
                    return null;
                }
            })() : null,
        };
        dialogueAnalysisResult = await analyzeDialogueForVoiceParams(
            panel.dialogue,
            character,
            panel.emotion
        ).catch(err => {
            console.error(`Dialogue analysis failed for panel ${panel.id}:`, err);
            return null;
        });
    }

    return {
        panel,
        visualVideoResult,
        visualAudioResult,
        dialogueAnalysisResult,
    };
}

/**
 * Analyze a batch of panels in parallel
 */
export async function analyzePanelBatch(
    panels: PanelAnalysisInput[],
    scope: "audio" | "video" | "all",
    projectId: string
): Promise<PanelAnalysisResult[]> {
    const analysisPromises = panels.map(panel => analyzePanel(panel, scope, projectId));
    return Promise.all(analysisPromises);
}

/**
 * Build a panel prompt section for AI
 */
function buildPanelPromptSection(result: PanelAnalysisResult): string {
    const { panel, visualVideoResult, visualAudioResult, dialogueAnalysisResult } = result;
    const p = panel;

    const actionSemantic = p.actionSemantic ? (() => {
        try {
            return JSON.parse(p.actionSemantic);
        } catch {
            return null;
        }
    })() : null;

    let promptSection = `
### 分镜 ${p.order}
- **动作**: ${p.action}
- **情绪**: ${p.emotion || "未指定"}
- **对话**: ${p.dialogue || "无"}
- **镜头类型**: ${p.cameraType || "未指定"}
- **机位角度**: ${p.cameraAngle || "未指定"}
- **节奏标签**: ${p.rhythmTag || "未指定"}
- **场景氛围**: ${p.sceneMood || "未指定"}
- **场景地点**: ${p.sceneSetting || "未指定"}
- **动作语义**: ${actionSemantic ? `强度=${actionSemantic.intensity}, 类别=${actionSemantic.category}, 阶段=${actionSemantic.phase}` : "未分析"}
- **前一帧**: ${p.prevPanel ? `动作="${p.prevPanel.action}", 情绪=${p.prevPanel.emotion || "无"}, 镜头=${p.prevPanel.cameraMotion || "无"}, 转场=${p.prevPanel.transitionType || "无"}` : "无（第一帧）"}
- **后一帧**: ${p.nextPanel ? `动作="${p.nextPanel.action}", 情绪=${p.nextPanel.emotion || "无"}` : "无（最后一帧）"}
- **当前配置**: ${p.currentConfig ? `时长=${p.currentConfig.duration || "无"}s, 镜头=${p.currentConfig.cameraMotion || "无"}, 角度=${p.currentConfig.cameraAngle || "无"}, 转场=${p.currentConfig.transitionType || "无"}, 节奏=${p.currentConfig.rhythmTag || "无"}` : "无"}
- **声音设计**: ${p.soundDesignSpec ? "已配置" : "未配置"}
- **场景开头**: ${p.isSceneStart ? "是" : "否"}
- **场景结尾**: ${p.isSceneEnd ? "是" : "否"}
- **延续分镜**: ${p.isExtension ? `是 (延续自 ID: ${p.previousPanelId})` : "否"}`;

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
 * Build duration context section for AI prompt based on project target duration
 */
function buildDurationContext(targetDuration: number, panelCount: number): string {
    const minutes = Math.round(targetDuration / 60);
    const avgDuration = Math.round(targetDuration / panelCount);

    let longShotGuidance = "";
    if (targetDuration >= 300) {
        // 5+ minutes: strongly encourage long shots
        longShotGuidance = `
- **强烈建议使用长分镜**：至少 30% 的分镜应为 30-90 秒
- 延续分镜必须使用 30-60 秒
- 环境/建立镜头建议 45-90 秒`;
    } else if (targetDuration >= 180) {
        // 3-5 minutes: encourage some long shots
        longShotGuidance = `
- **建议使用长分镜**：包含 2-3 个 30-60 秒的长镜头
- 延续分镜应使用 25-45 秒
- 情感/转场镜头可用 20-40 秒`;
    } else if (targetDuration >= 60) {
        // 1-3 minutes: moderate approach
        longShotGuidance = `
- 可以在情感高潮处使用 15-30 秒长镜头
- 大部分分镜保持 8-15 秒`;
    } else {
        // Under 1 minute: keep it snappy
        longShotGuidance = `
- 保持节奏紧凑，每镜 5-10 秒
- 仅在核心场景使用 12-15 秒`;
    }

    return `- **目标总时长**: ${targetDuration} 秒（约 ${minutes} 分钟）
- **当前分镜数**: ${panelCount} 格
- **建议平均时长**: ${avgDuration} 秒/镜
${longShotGuidance}

**重要**：分配时长时，确保所有分镜时长之和接近目标总时长 ${targetDuration} 秒。`;
}

/**
 * Build the complete analysis prompt for AI
 */
export function buildAnalysisPrompt(analysisResults: PanelAnalysisResult[], targetDuration: number = 180): string {
    const panelSections = analysisResults.map(buildPanelPromptSection).join("\n");
    const panelCount = analysisResults.length;
    const avgDuration = Math.round(targetDuration / panelCount);

    // Build duration guidance based on target
    const durationContext = buildDurationContext(targetDuration, panelCount);

    return `你是一位专业的动态漫画视频导演。分析以下分镜序列，为每个分镜提供智能视频配置建议。

## 项目时长规划
${durationContext}

## 分析原则

1. **时长 (duration)** - 充分利用 2-120 秒范围:
   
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
   - 延续分镜 (isExtension=true): **30-60秒**（必须使用长时长！）
   - 场景转换 + fade/dissolve 转场: 20-40秒
   - 情感高潮/情绪爆发场景: 15-30秒
   - 环境空镜/建立镜头 (wide + static): 30-90秒
   - 回忆/闪回蒙太奇: 40-90秒
   - 缓慢推进的悬疑/紧张场景: 30-60秒
   - 战斗序列（多动作连续）: 20-45秒
   
   **触发长时长的条件（满足任一即建议 30+ 秒）**:
   - isExtension=true（延续分镜）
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

8. **延续关系 (Extension)** - 必须使用长时长:
   - **延续分镜 (isExtension=true)**: 
     - 使用 cut 转场保持连续性
     - 镜头运动保持与前一分镜一致或渐变
     - **强制使用长时长：30-60 秒（这是延续分镜的核心价值！）**
     - 适合展现连续动作、情绪渐变、环境变化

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
    "reasoning": "..."
  }
]

重要提示：
- 确保转场效果与前一帧连贯
- 考虑整体节奏，避免所有分镜都用相同参数
- 综合考虑视觉分析和对话分析的结果
- 只返回 JSON，不要其他文字。`;
}

/**
 * Call AI model to generate video configurations
 */
export async function callVideoAnalysisAI(prompt: string): Promise<string> {
    const client = getGeminiClient();

    const response = await client.models.generateContent({
        model: MODEL_CONFIG.videoAnalysis,
        contents: prompt,
        config: {
            temperature: 0.3,
            responseMimeType: "application/json"
        }
    });

    return response.text || "";
}

/**
 * Load project data and transform into PanelAnalysisInput format
 */
export async function loadPanelDataForAnalysis(
    project: Project & {
        panels: Panel[];
        characters?: Character[];
        story?: {
            scenes?: {
                id: string;
                mood: string | null;
                setting: string | null;
            }[];
        } | null;
    },
    panelsToProcess: Panel[]
): Promise<PanelAnalysisInput[]> {
    return Promise.all(panelsToProcess.map(async (p) => {
        const allPanels = project.panels || [];
        const panelIndex = allPanels.findIndex(panel => panel.id === p.id);
        const prevPanel = panelIndex > 0 ? allPanels[panelIndex - 1] : null;
        const nextPanel = panelIndex < allPanels.length - 1 ? allPanels[panelIndex + 1] : null;

        // Find scene for this panel
        const scene = project.story?.scenes?.find(s => s.id === p.sceneId) || project.story?.scenes?.[0];

        // Load image data if imageUrl exists
        let imageData: string | null = null;
        if (p.imageUrl) {
            imageData = (await loadImageAsBase64(p.imageUrl)) || null;
        }

        // Find characters for this panel (if dialogue exists)
        // Convert Prisma character data to CharacterForAnalysis format
        const characters: CharacterForAnalysis[] = (project.characters || []).map(char => ({
            id: char.id,
            name: char.name,
            gender: char.gender || null,
            ageRange: char.ageRange || null,
            profession: char.profession || null,
            personality: char.personality,
            voiceConfig: typeof char.voiceConfig === 'string'
                ? char.voiceConfig
                : (char.voiceConfig ? JSON.stringify(char.voiceConfig) : null),
            voiceId: char.voiceId || null,
        }));

        return {
            id: p.id,
            order: p.order,
            action: p.action,
            emotion: p.emotion,
            dialogue: p.dialogue,
            actionSemantic: p.actionSemantic || null,
            cameraType: p.cameraType,
            cameraAngle: p.cameraAngle,
            rhythmTag: p.rhythmTag,
            sceneId: p.sceneId,
            sceneMood: scene?.mood || null,
            sceneSetting: scene?.setting || null,
            imageUrl: p.imageUrl,
            imageData,
            characters,
            prevPanel: prevPanel ? {
                action: prevPanel.action,
                emotion: prevPanel.emotion,
                cameraMotion: prevPanel.cameraMotion || null,
                transitionType: prevPanel.transitionType || null,
            } : null,
            nextPanel: nextPanel ? {
                action: nextPanel.action,
                emotion: nextPanel.emotion,
            } : null,
            currentConfig: {
                duration: p.videoDuration || null,
                cameraMotion: p.cameraMotion || null,
                cameraAngle: p.cameraAngle || null,
                transitionType: p.transitionType || null,
                rhythmTag: p.rhythmTag || null,
            },
            soundDesignSpec: typeof p.soundDesignSpec === 'string'
                ? p.soundDesignSpec
                : (p.soundDesignSpec ? JSON.stringify(p.soundDesignSpec) : null),
            // Extension and scene relationship fields
            previousPanelId: p.previousPanelId,
            isSceneStart: !prevPanel || prevPanel.sceneId !== p.sceneId,
            isSceneEnd: !nextPanel || nextPanel.sceneId !== p.sceneId,
            isExtension: !!p.previousPanelId,
        };
    }));
}

/**
 * Perform batch analysis on prepared panel data
 */
export async function performBatchAnalysis(
    panelsData: PanelAnalysisInput[],
    scope: "audio" | "video" | "all",
    projectId: string,
    targetDuration: number = 180
): Promise<VideoDirectorConfig[]> {
    const analysisResults = await analyzePanelBatch(panelsData, scope, projectId);

    // Generate prompt with project target duration context
    const prompt = buildAnalysisPrompt(analysisResults, targetDuration);

    // Call AI
    try {
        const aiResponseText = await callVideoAnalysisAI(prompt);
        const batchConfigs = parseAIBatchConfigs(aiResponseText);

        const configs: VideoDirectorConfig[] = [];

        if (batchConfigs.length > 0) {
            for (const config of batchConfigs) {
                const analysisResult = analysisResults.find(r => r.panel.order === config.order);
                if (!analysisResult) continue;

                const { panel, visualVideoResult, visualAudioResult, dialogueAnalysisResult } = analysisResult;

                // Build final config using config builder
                const finalConfig = buildVideoDirectorConfig(
                    panel,
                    config,
                    scope,
                    visualVideoResult,
                    visualAudioResult,
                    dialogueAnalysisResult
                );

                configs.push(finalConfig);
            }
        } else {
            // Fill with defaults if AI provided no structured output
            for (const { panel } of analysisResults) {
                configs.push(createDefaultConfig(panel, scope, "默认配置（AI分析失败）"));
            }
        }

        return configs;
    } catch (error) {
        console.error("AI Analysis Batch Error:", error);
        // Fill with defaults on error
        return analysisResults.map(({ panel }) =>
            createDefaultConfig(panel, scope, "默认配置（处理错误）")
        );
    }
}

function createDefaultConfig(
    panel: PanelAnalysisInput,
    scope: "audio" | "video" | "all",
    reasoning: string
): VideoDirectorConfig {
    const defaultConfig = buildDefaultVideoConfig(panel.id, {
        currentConfig: panel.currentConfig
    });
    defaultConfig.reasoning = reasoning;

    // Preserve existing sound design if scope includes audio
    if (scope === "all" || scope === "audio") {
        if (panel.soundDesignSpec) {
            try {
                defaultConfig.soundDesign = JSON.parse(panel.soundDesignSpec);
            } catch {
                // Ignore parse errors
            }
        }
    }
    return defaultConfig;
}
