import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { getProjectId, handleApiError, successResponse, notFoundResponse } from "@/lib/apiUtils";
import { getGeminiClient, MODEL_CONFIG } from "@/lib/geminiConfig";
import type { SoundDesignSpec, SoundEffectTrigger, BGMPlan, VoiceConfig, Character } from "@/types/project";
import { serializeSoundDesignSpec, isValidBGMMood, getBPMRangeForMood, type BGMMood } from "@/lib/soundDesign";
import { emitTaskUpdate, emitTaskComplete } from "@/lib/socket";
import { loadImageAsBase64 } from "@/lib/panelGeneration";
import { analyzeImageForVideoParams, analyzeImageForAudioParams } from "@/lib/ai/visualParameterAnalysis";
import { analyzeDialogueForVoiceParams } from "@/lib/voiceParameterRecommendation";
import {
    parseAIBatchConfigs,
    buildDefaultVideoConfig,
    validateCameraMotion,
    validateCameraAngle,
    validateTransitionType,
    validateRhythmTag,
    validateDuration,
    validateBGMMood,
    validateSoundEffect,
} from "@/lib/ai/videoConfigBuilder";

interface VideoDirectorConfig {
    panelId: string;
    // Video parameters
    duration: number;
    cameraMotion: string;
    cameraAngle: string | null;
    transitionType: string;
    rhythmTag: string | null;
    timelineConfig?: {
        timelineStart?: number;
        subtitleInTime?: number;
        subtitleOutTime?: number;
    };
    // Audio parameters
    voiceConfig?: VoiceConfig;
    narration?: {
        voiceConfig?: VoiceConfig;
        emotionOverride?: string;
        volume?: number;
    };
    volumeBalance?: {
        voiceVolume: number;
        bgmVolume: number;
        sfxVolume: number;
    };
    bgmMood: string; // Legacy field, kept for backward compatibility
    soundDesign?: SoundDesignSpec;
    bgmNarrationAdjustment?: {
        volumeReduction?: number;
        fadeOutBeforeNarration?: boolean;
        fadeInAfterNarration?: boolean;
    };
    reasoning: string;
}

// Simplified character type for analysis (only fields needed for voice parameter recommendation)
interface CharacterForAnalysis {
    id: string;
    name: string;
    gender: string | null;
    ageRange: string | null;
    profession: string | null;
    personality: string | null;
    voiceConfig: string | null; // JSON string
    voiceId: string | null;
}

interface PanelAnalysisInput {
    id: string;
    order: number;
    action: string;
    emotion: string | null;
    dialogue: string | null;
    actionSemantic: string | null;
    cameraType: string | null;
    cameraAngle: string | null;
    rhythmTag: string | null;
    sceneId: string | null;
    sceneMood: string | null;
    sceneSetting: string | null;
    imageUrl: string | null;
    imageData?: string | null; // Base64 encoded image data
    characters?: CharacterForAnalysis[]; // Characters for voice parameter recommendation
    prevPanel: {
        action: string;
        emotion: string | null;
        cameraMotion: string | null;
        transitionType: string | null;
    } | null;
    nextPanel: {
        action: string;
        emotion: string | null;
    } | null;
    currentConfig: {
        duration: number | null;
        cameraMotion: string | null;
        cameraAngle: string | null;
        transitionType: string | null;
        rhythmTag: string | null;
        // bgmMood is deprecated - use soundDesignSpec instead
    } | null;
    soundDesignSpec?: string | null; // Current sound design spec
    // Extension and scene relationship fields
    previousPanelId: string | null;  // Extension relationship
    isSceneStart: boolean;           // Is first panel in scene
    isSceneEnd: boolean;             // Is last panel in scene
    isExtension: boolean;            // Is extension of previous panel
}

// POST /api/projects/[id]/video/analyze
// Analyze all panels and suggest video configurations using AI
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    let taskId: string | undefined;
    let projectId: string | undefined;

    try {
        projectId = await getProjectId(params);

        // Parse request body for scope and filter options
        let requestBody: {
            scope?: "audio" | "video" | "all";
            panelIds?: string[];
            sceneIds?: string[];
        } = {};

        try {
            requestBody = await request.json().catch(() => ({}));
        } catch {
            // Request body is optional
        }

        const scope = requestBody.scope || "all";
        const filterPanelIds = requestBody.panelIds;
        const filterSceneIds = requestBody.sceneIds;

        // Fetch project with panels and scenes
        const project = await prisma.project.findUnique({
            where: { id: projectId },
            include: {
                panels: {
                    orderBy: { order: "asc" },
                    select: {
                        id: true,
                        order: true,
                        action: true,
                        emotion: true,
                        dialogue: true,
                        actionSemantic: true,
                        cameraType: true,
                        cameraAngle: true,
                        rhythmTag: true,
                        sceneId: true,
                        imageUrl: true,
                        videoDuration: true,
                        cameraMotion: true,
                        transitionType: true,
                        soundDesignSpec: true,
                        previousPanelId: true,
                    }
                },
                characters: {
                    select: {
                        id: true,
                        name: true,
                        gender: true,
                        ageRange: true,
                        profession: true,
                        personality: true,
                        voiceConfig: true,
                        voiceId: true,
                    }
                },
                story: {
                    include: {
                        scenes: {
                            orderBy: { order: "asc" },
                            select: {
                                id: true,
                                mood: true,
                                setting: true,
                            }
                        }
                    }
                }
            }
        });

        if (!project) {
            return notFoundResponse("Project");
        }

        // Filter panels based on request parameters
        let panelsToAnalyze = project.panels;
        if (filterPanelIds && filterPanelIds.length > 0) {
            panelsToAnalyze = panelsToAnalyze.filter(p => filterPanelIds.includes(p.id));
        }
        if (filterSceneIds && filterSceneIds.length > 0) {
            panelsToAnalyze = panelsToAnalyze.filter(p => p.sceneId && filterSceneIds.includes(p.sceneId));
        }

        if (panelsToAnalyze.length === 0) {
            return successResponse({ configs: [], message: "No panels to analyze" });
        }

        // Build enhanced context for AI analysis
        const panelsData: PanelAnalysisInput[] = await Promise.all(panelsToAnalyze.map(async (p) => {
            const allPanels = project.panels;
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
                gender: char.gender,
                ageRange: char.ageRange,
                profession: char.profession,
                personality: char.personality,
                voiceConfig: typeof char.voiceConfig === 'string' ? char.voiceConfig : (char.voiceConfig ? JSON.stringify(char.voiceConfig) : null),
                voiceId: char.voiceId,
            }));

            return {
                id: p.id,
                order: p.order,
                action: p.action,
                emotion: p.emotion,
                dialogue: p.dialogue,
                actionSemantic: p.actionSemantic,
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
                    cameraMotion: prevPanel.cameraMotion,
                    transitionType: prevPanel.transitionType,
                } : null,
                nextPanel: nextPanel ? {
                    action: nextPanel.action,
                    emotion: nextPanel.emotion,
                } : null,
                currentConfig: {
                    duration: p.videoDuration,
                    cameraMotion: p.cameraMotion,
                    cameraAngle: p.cameraAngle,
                    transitionType: p.transitionType,
                    rhythmTag: p.rhythmTag,
                },
                soundDesignSpec: p.soundDesignSpec,
                // Extension and scene relationship fields
                previousPanelId: p.previousPanelId,
                isSceneStart: !prevPanel || prevPanel.sceneId !== p.sceneId,
                isSceneEnd: !nextPanel || nextPanel.sceneId !== p.sceneId,
                isExtension: !!p.previousPanelId,
            };
        }));

        // Create Task Record (RUNNING)
        try {
            const task = await prisma.asyncTask.create({
                data: {
                    projectId,
                    type: 'AI_ANALYSIS',
                    status: 'RUNNING',
                    metadata: JSON.stringify({
                        target: 'video_director',
                        panelCount: panelsData.length,
                        scope
                    })
                }
            });
            taskId = task.id;
        } catch (e) {
            console.error("Failed to create analysis task:", e);
        }

        // AI Analysis
        const client = getGeminiClient();

        const configs: VideoDirectorConfig[] = [];

        // Process in batches to avoid token limits
        const batchSize = 5;
        for (let i = 0; i < panelsData.length; i += batchSize) {
            const batch = panelsData.slice(i, i + batchSize);

            // Perform visual and dialogue analysis in parallel for this batch
            const analysisPromises = batch.map(async (panel) => {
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

                // Find character for dialogue analysis
                let dialogueAnalysisResult = null;
                if (panel.dialogue && panel.characters && panel.characters.length > 0 && (scope === "all" || scope === "audio")) {
                    // Try to find character from dialogue or use first character
                    const charForAnalysis = panel.characters[0]; // Simplified: use first character, can be improved
                    // Convert CharacterForAnalysis to Character for the analysis function
                    const character: Character = {
                        id: charForAnalysis.id,
                        projectId: projectId!, // Use current projectId (guaranteed to be defined here)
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
            });

            const analysisResults = await Promise.all(analysisPromises);

            // ... (prompt generation and API call logic remains the same) ...

            // Calculate progress
            const currentProgress = Math.min(99, Math.round(((i + batch.length) / panelsData.length) * 100));

            // Update task progress if taskId exists
            if (taskId) {
                await prisma.asyncTask.update({
                    where: { id: taskId },
                    data: { progress: currentProgress }
                }).catch(console.error);

                emitTaskUpdate({
                    taskId,
                    projectId,
                    status: "RUNNING",
                    progress: currentProgress
                });
            }

            const prompt = `你是一位专业的动态漫画视频导演。分析以下分镜序列，为每个分镜提供智能视频配置建议。

## 分析原则

1. **时长 (duration)**: 
   - 高强度动作（战斗、奔跑、爆炸）: 2-3秒
   - 中等动作（对话、移动）: 4-5秒
   - 情绪场景（沉思、回忆、情感表达）: 5-7秒
   - 静态场景（风景、特写）: 6-8秒
   - 延续分镜（isExtension=true）: 可延长至 10-30秒
   - 长镜头/过渡场景: 可达 60-120秒

2. **镜头运动 (cameraMotion)**:
   - 根据动作方向选择：向前冲用 zoom_in，后退用 zoom_out
   - 根据动作类型：快速动作用 shake，静态用 static
   - 考虑 cameraType：close-up 多用 zoom_in/out，wide 多用 pan

3. **转场效果 (transitionType)**:
   - 场景切换：用 fade 或 dissolve
   - 动作连贯：用 cut
   - 情绪过渡：用 fade
   - 时间跳跃：用 wipe
   - 考虑前一帧的 transitionType，保持连贯性

4. **BGM 氛围 (bgmMood)**:
   - 根据场景 mood 和情绪选择
   - 考虑情绪变化：从紧张到平静用 calm，从平静到紧张用 tense
   - 战斗场景用 epic，悲伤场景用 sad

5. **声音设计 (soundDesign)**:
   - **音效 (soundEffects)**: 根据动作类型推荐音效触发点
     - 战斗/冲击动作：impact, explosion（在动作发生时刻触发，约30-50%时长位置）
     - 移动动作：footstep, whoosh（在动作开始，约20%时长位置）
     - 开门/关门：door（在动作时刻，约40%时长位置）
     - 强度根据动作强度：高强度用 high，中等用 medium，轻微用 low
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

7. **场景关系**:
   - **场景开头 (isSceneStart=true)**: 建议使用 fade 或 dissolve 转场进入，BGM fadeIn=true
   - **场景结尾 (isSceneEnd=true)**: 建议使用 fade 转场离开，BGM fadeOut=true
   - **同场景内**: 使用 cut 保持流畅

8. **延续关系 (Extension)**:
   - **延续分镜 (isExtension=true)**: 
     - 使用 cut 转场保持连续性
     - 镜头运动保持与前一分镜一致或渐变
     - 可考虑更长时长（超过 8 秒）

## 分镜列表
${analysisResults.map(({ panel, visualVideoResult, visualAudioResult, dialogueAnalysisResult }) => {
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
  - 推荐音效: ${visualAudioResult.soundEffects?.map(sfx => `${sfx.type}@${sfx.triggerTime}s`).join(", ") || "无"}
  - 置信度: ${(visualAudioResult.confidence * 100).toFixed(0)}%`;
                }

                // Add dialogue analysis results if available
                if (dialogueAnalysisResult && dialogueAnalysisResult.confidence > 0.5) {
                    promptSection += `
- **对话分析（语音参数）**: ${dialogueAnalysisResult.reasoning}
  - 推荐音色: ${dialogueAnalysisResult.timbre || "未推荐"}
  - 推荐语速: ${dialogueAnalysisResult.speed || "未推荐"}
  - 情绪变化: ${dialogueAnalysisResult.emotionVariation !== null ? (dialogueAnalysisResult.emotionVariation ? "是" : "否") : "未推荐"}
  - 说话习惯: ${dialogueAnalysisResult.speechHabits || "未推荐"}
  - 置信度: ${(dialogueAnalysisResult.confidence * 100).toFixed(0)}%`;
                }

                return promptSection;
            }).join("\n")}

## 输出要求
返回 JSON 数组，每个元素对应一个分镜。根据调整范围（scope）参数，只返回相关字段：
- scope="video": 只返回视频参数（duration, cameraMotion, cameraAngle, transitionType, rhythmTag, timelineConfig）
- scope="audio": 只返回音频参数（voiceConfig, narration, volumeBalance, soundDesign, bgmNarrationAdjustment）
- scope="all": 返回所有参数

完整格式示例（scope="all"时）:
[
  {
    "order": 1,
    // 视频参数
    "duration": 5,         // 2-8秒，根据动作强度和情绪调整
    "cameraMotion": "zoom_in",  // zoom_in | zoom_out | pan_left | pan_right | shake | static
    "cameraAngle": "eye-level", // eye-level | high-angle | low-angle | dutch | bird-eye | worm-eye | null
    "transitionType": "cut",    // cut | fade | dissolve | wipe
    "rhythmTag": "normal",      // slow | normal | fast | dramatic | pause | null
    "timelineConfig": {         // 可选
      "timelineStart": 0,
      "subtitleInTime": 0.5,
      "subtitleOutTime": 4.5
    },
    // 音频参数
    "bgmMood": "tense",    // tense | sad | epic | calm | mysterious (保持向后兼容)
    "voiceConfig": {       // 可选，角色语音参数
      "voiceId": "voice_name",
      "timbre": "light",   // light | thick
      "speed": "normal",   // slow | normal | fast
      "emotionVariation": true,
      "speechHabits": "说话习惯描述"
    },
    "narration": {         // 可选，旁白配置
      "voiceConfig": {
        "voiceId": "narration_voice",
        "timbre": "thick",
        "speed": "slow"
      },
      "emotionOverride": "calm",
      "volume": 0.9
    },
    "volumeBalance": {     // 可选，音量平衡
      "voiceVolume": 1.0,
      "bgmVolume": 0.3,
      "sfxVolume": 0.7
    },
    "soundDesign": {
      "voiceLine": {       // 可选，角色音线配置
        "characterId": "character_id",
        "voiceConfig": { /* 同 voiceConfig */ },
        "emotionOverride": "emotion"
      },
      "soundEffects": [
        {
          "type": "impact",
          "triggerTime": 1.5,
          "intensity": "high",
          "description": "战斗冲击音效"
        }
      ],
      "bgm": {
        "mood": "tense",
        "bpmRange": [120, 140],
        "entryPoint": 0,
        "climaxPoint": 3.0,
        "fadeIn": true,
        "fadeOut": false,
        "narrationAdjustment": {  // 可选，BGM旁白协调
          "volumeReduction": 0.3,
          "fadeOutBeforeNarration": true,
          "fadeInAfterNarration": true
        }
      }
    },
    "bgmNarrationAdjustment": {  // 可选，全局BGM旁白协调（如果soundDesign.bgm中没有）
      "volumeReduction": 0.3,
      "fadeOutBeforeNarration": true,
      "fadeInAfterNarration": true
    },
    "reasoning": "详细说明推理逻辑，包括：为什么选择这个时长、镜头运动的原因、转场选择的考虑、BGM选择的依据、音效触发点的理由、语音参数的选择依据"
  }
]

重要提示：
- 确保转场效果与前一帧连贯
- 考虑整体节奏，避免所有分镜都用相同参数
- 根据动作语义的 intensity 调整 duration 和 cameraMotion
- 场景切换时使用 fade 或 dissolve
- 综合考虑视觉分析和对话分析的结果
- 只返回 JSON，不要其他文字。`;

            try {
                const response = await client.models.generateContent({
                    model: MODEL_CONFIG.videoAnalysis,
                    contents: prompt,
                    config: {
                        temperature: 0.3,
                        responseMimeType: "application/json"
                    }
                });

                const text = response.text || "";
                const batchConfigs = parseAIBatchConfigs(text);

                if (batchConfigs.length > 0) {
                    for (const config of batchConfigs) {
                        const analysisResult = analysisResults.find(r => r.panel.order === config.order);
                        if (!analysisResult) continue;

                        const { panel, visualVideoResult, visualAudioResult, dialogueAnalysisResult } = analysisResult;

                        // Build final config based on scope
                        const finalConfig: VideoDirectorConfig = {
                            panelId: panel.id,
                            duration: 5, // Default
                            cameraMotion: "static", // Default
                            cameraAngle: null,
                            transitionType: "cut", // Default
                            rhythmTag: null,
                            bgmMood: "calm", // Default
                            reasoning: config.reasoning || ""
                        };

                        // Process video parameters (if scope includes video)
                        if (scope === "all" || scope === "video") {
                            // Use AI recommendation or visual analysis result or current config
                            const aiDuration = config.duration;
                            const visualDuration = visualVideoResult?.duration;
                            finalConfig.duration = validateDuration(
                                aiDuration || visualDuration || panel.currentConfig?.duration,
                                5
                            );

                            const aiCameraMotion = config.cameraMotion;
                            const visualCameraMotion = visualVideoResult?.cameraMotion;
                            finalConfig.cameraMotion = validateCameraMotion(
                                aiCameraMotion || visualCameraMotion || panel.currentConfig?.cameraMotion,
                                "static"
                            );

                            const aiCameraAngle = config.cameraAngle;
                            const visualCameraAngle = visualVideoResult?.cameraAngle;
                            finalConfig.cameraAngle = validateCameraAngle(
                                aiCameraAngle !== undefined ? aiCameraAngle : (visualCameraAngle || panel.currentConfig?.cameraAngle),
                                null
                            );

                            const aiTransition = config.transitionType;
                            let transition = validateTransitionType(
                                aiTransition || panel.currentConfig?.transitionType,
                                "cut"
                            );

                            // Optimize transition based on previous panel
                            if (panel.prevPanel?.transitionType === "fade" && transition === "cut") {
                                transition = "fade";
                            }
                            finalConfig.transitionType = transition;

                            const aiRhythmTag = config.rhythmTag;
                            const visualRhythmTag = visualVideoResult?.rhythmTag;
                            finalConfig.rhythmTag = validateRhythmTag(
                                aiRhythmTag !== undefined ? aiRhythmTag : (visualRhythmTag || panel.currentConfig?.rhythmTag),
                                null
                            );

                            // Timeline config
                            if (config.timelineConfig) {
                                finalConfig.timelineConfig = {
                                    timelineStart: config.timelineConfig.timelineStart,
                                    subtitleInTime: config.timelineConfig.subtitleInTime,
                                    subtitleOutTime: config.timelineConfig.subtitleOutTime,
                                };
                            }
                        } else {
                            // Keep existing video config when scope is audio-only
                            finalConfig.duration = panel.currentConfig?.duration || 5;
                            finalConfig.cameraMotion = panel.currentConfig?.cameraMotion || "static";
                            finalConfig.cameraAngle = panel.currentConfig?.cameraAngle || null;
                            finalConfig.transitionType = panel.currentConfig?.transitionType || "cut";
                            finalConfig.rhythmTag = panel.currentConfig?.rhythmTag || null;
                        }

                        // Process audio parameters (if scope includes audio)
                        if (scope === "all" || scope === "audio") {
                            // BGM Mood
                            const aiBgmMood = config.bgmMood;
                            const visualBgmMood = visualAudioResult?.bgmMood;
                            finalConfig.bgmMood = validateBGMMood(
                                aiBgmMood || visualBgmMood,
                                "calm"
                            );

                            // Voice Config (from dialogue analysis or AI recommendation)
                            if (config.voiceConfig || dialogueAnalysisResult) {
                                finalConfig.voiceConfig = {
                                    ...(config.voiceConfig || {}),
                                    ...(dialogueAnalysisResult ? {
                                        timbre: dialogueAnalysisResult.timbre || config.voiceConfig?.timbre,
                                        speed: dialogueAnalysisResult.speed || config.voiceConfig?.speed,
                                        emotionVariation: dialogueAnalysisResult.emotionVariation ?? config.voiceConfig?.emotionVariation,
                                        speechHabits: dialogueAnalysisResult.speechHabits || config.voiceConfig?.speechHabits,
                                    } : {}),
                                    voiceId: config.voiceConfig?.voiceId || (panel.characters && panel.characters.length > 0 ? (panel.characters[0].voiceId || "default") : "default")
                                } as VoiceConfig;
                            }

                            // Narration
                            if (config.narration) {
                                finalConfig.narration = config.narration;
                            }

                            // Volume Balance
                            if (config.volumeBalance) {
                                finalConfig.volumeBalance = config.volumeBalance;
                            }

                            // Sound Design
                            const soundDesign: SoundDesignSpec = {};

                            // Voice Line
                            if (config.soundDesign?.voiceLine || finalConfig.voiceConfig) {
                                soundDesign.voiceLine = {
                                    characterId: config.soundDesign?.voiceLine?.characterId || (panel.characters && panel.characters.length > 0 ? panel.characters[0].id : undefined),
                                    voiceConfig: config.soundDesign?.voiceLine?.voiceConfig || finalConfig.voiceConfig,
                                    emotionOverride: config.soundDesign?.voiceLine?.emotionOverride || panel.emotion || undefined,
                                };
                            }

                            // Sound Effects (from AI or visual analysis)
                            const aiSoundEffects = config.soundDesign?.soundEffects;
                            const visualSoundEffects = visualAudioResult?.soundEffects;
                            const soundEffectsToUse = aiSoundEffects || visualSoundEffects;

                            if (soundEffectsToUse && Array.isArray(soundEffectsToUse)) {
                                const validSoundEffects: SoundEffectTrigger[] = soundEffectsToUse
                                    .map(sfx => validateSoundEffect(sfx, finalConfig.duration))
                                    .filter((sfx): sfx is SoundEffectTrigger => sfx !== null);

                                if (validSoundEffects.length > 0) {
                                    soundDesign.soundEffects = validSoundEffects;
                                }
                            }

                            // BGM Plan
                            if (config.soundDesign?.bgm) {
                                const bgm = config.soundDesign.bgm;
                                const validBgmMood: BGMMood = isValidBGMMood(bgm.mood) ? bgm.mood : finalConfig.bgmMood as BGMMood;

                                let bpmRange: [number, number];
                                if (bgm.bpmRange && Array.isArray(bgm.bpmRange) && bgm.bpmRange.length === 2) {
                                    const [min, max] = bgm.bpmRange;
                                    bpmRange = [
                                        Math.max(40, Math.min(180, min)),
                                        Math.max(40, Math.min(180, max))
                                    ];
                                } else {
                                    bpmRange = getBPMRangeForMood(validBgmMood);
                                }

                                const bgmPlan: BGMPlan = {
                                    mood: validBgmMood,
                                    bpmRange,
                                    entryPoint: typeof bgm.entryPoint === "number"
                                        ? Math.max(0, Math.min(finalConfig.duration, bgm.entryPoint))
                                        : 0,
                                    climaxPoint: typeof bgm.climaxPoint === "number"
                                        ? Math.max(0, Math.min(finalConfig.duration, bgm.climaxPoint))
                                        : finalConfig.duration * 0.6,
                                    fadeIn: typeof bgm.fadeIn === "boolean" ? bgm.fadeIn : true,
                                    fadeOut: typeof bgm.fadeOut === "boolean" ? bgm.fadeOut : false,
                                    narrationAdjustment: bgm.narrationAdjustment || config.bgmNarrationAdjustment,
                                };
                                soundDesign.bgm = bgmPlan;
                            } else if (finalConfig.bgmMood) {
                                // Create default BGM plan if not provided
                                const bpmRange = getBPMRangeForMood(finalConfig.bgmMood as BGMMood);
                                soundDesign.bgm = {
                                    mood: finalConfig.bgmMood as BGMMood,
                                    bpmRange,
                                    entryPoint: 0,
                                    climaxPoint: finalConfig.duration * 0.6,
                                    fadeIn: true,
                                    fadeOut: false,
                                };
                            }

                            if (Object.keys(soundDesign).length > 0) {
                                finalConfig.soundDesign = soundDesign;
                            }

                            // BGM Narration Adjustment (global)
                            if (config.bgmNarrationAdjustment) {
                                finalConfig.bgmNarrationAdjustment = config.bgmNarrationAdjustment;
                            }
                        } else {
                            // Keep existing audio config when scope is video-only
                            // Parse existing soundDesignSpec if available
                            if (panel.soundDesignSpec) {
                                try {
                                    finalConfig.soundDesign = JSON.parse(panel.soundDesignSpec);
                                } catch {
                                    // Ignore parse errors
                                }
                            }
                        }

                        configs.push(finalConfig);
                    }
                } else {
                    // Fill with defaults for this batch if AI analysis failed
                    for (const { panel } of analysisResults) {
                        const defaultConfig = buildDefaultVideoConfig(panel.id, panel);
                        defaultConfig.reasoning = "默认配置（AI分析失败）";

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

                        configs.push(defaultConfig);
                    }
                }
            } catch (batchError) {
                console.error("AI analysis batch error:", batchError);
                // Fill with defaults for this batch
                for (const { panel } of analysisResults) {
                    const defaultConfig = buildDefaultVideoConfig(panel.id, panel);
                    defaultConfig.reasoning = "默认配置（处理错误）";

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

                    configs.push(defaultConfig);
                }
            }
        }

        // Update task success
        if (taskId) {
            await prisma.asyncTask.update({
                where: { id: taskId },
                data: {
                    status: "SUCCEEDED",
                    progress: 100
                }
            }).catch(console.error);

            // Notify frontend via WebSocket
            emitTaskComplete({
                projectId,
                taskId,
                status: "SUCCEEDED",
                progress: 100
            });
        }

        return successResponse({
            configs,
            totalPanels: panelsToAnalyze.length,
            analyzedPanels: panelsToAnalyze.length,
            message: "Analysis complete"
        });

    } catch (error) {
        // Update task failure
        if (taskId) {
            const errorMsg = error instanceof Error ? error.message : "Unknown error";
            await prisma.asyncTask.update({
                where: { id: taskId },
                data: {
                    status: "FAILED",
                    error: errorMsg,
                    progress: 100
                }
            }).catch(console.error);

            // Notify frontend via WebSocket
            if (projectId) {
                emitTaskUpdate({
                    projectId,
                    taskId,
                    status: "FAILED",
                    progress: 100,
                    error: errorMsg
                });
            }
        }
        return handleApiError(error, "analyze video");
    }
}

// PATCH /api/projects/[id]/video/analyze
// Apply analyzed configs to panels
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        await getProjectId(params);
        const body = await request.json();
        const { configs } = body as { configs: VideoDirectorConfig[] };

        if (!configs || !Array.isArray(configs)) {
            return successResponse({ error: "Invalid configs" }, 400);
        }

        // Update each panel with video config and sound design
        for (const config of configs) {
            const updateData: {
                videoDuration?: number;
                cameraMotion?: string;
                cameraAngle?: string | null;
                transitionType?: string;
                rhythmTag?: string | null;
                timelineStart?: number | null;
                subtitleInTime?: number | null;
                subtitleOutTime?: number | null;
                soundDesignSpec?: string;
            } = {};

            // Update video parameters
            if (config.duration !== undefined) {
                updateData.videoDuration = config.duration;
            }
            if (config.cameraMotion !== undefined) {
                updateData.cameraMotion = config.cameraMotion;
            }
            if (config.cameraAngle !== undefined) {
                updateData.cameraAngle = config.cameraAngle;
            }
            if (config.transitionType !== undefined) {
                updateData.transitionType = config.transitionType;
            }
            if (config.rhythmTag !== undefined) {
                updateData.rhythmTag = config.rhythmTag;
            }
            if (config.timelineConfig) {
                if (config.timelineConfig.timelineStart !== undefined) {
                    updateData.timelineStart = config.timelineConfig.timelineStart;
                }
                if (config.timelineConfig.subtitleInTime !== undefined) {
                    updateData.subtitleInTime = config.timelineConfig.subtitleInTime;
                }
                if (config.timelineConfig.subtitleOutTime !== undefined) {
                    updateData.subtitleOutTime = config.timelineConfig.subtitleOutTime;
                }
            }

            // Update sound design spec if provided
            if (config.soundDesign) {
                // Merge voiceConfig and narration into soundDesign if they exist
                const mergedSoundDesign: SoundDesignSpec = { ...config.soundDesign };

                // Add voiceLine if voiceConfig is provided
                if (config.voiceConfig && !mergedSoundDesign.voiceLine) {
                    mergedSoundDesign.voiceLine = {
                        voiceConfig: config.voiceConfig,
                    };
                }

                // Add narration if provided
                if (config.narration) {
                    mergedSoundDesign.narration = config.narration;
                }

                // Add volumeBalance to soundDesign if provided (store as metadata)
                // Note: volumeBalance is typically used at mixing time, not stored in panel
                // But we can store it in soundDesignSpec for reference

                // Add bgmNarrationAdjustment to BGM if provided
                if (config.bgmNarrationAdjustment && mergedSoundDesign.bgm) {
                    mergedSoundDesign.bgm.narrationAdjustment = config.bgmNarrationAdjustment;
                } else if (config.bgmNarrationAdjustment && !mergedSoundDesign.bgm) {
                    // Create BGM with narrationAdjustment if BGM doesn't exist
                    mergedSoundDesign.bgm = {
                        mood: config.bgmMood as BGMMood || "calm",
                        narrationAdjustment: config.bgmNarrationAdjustment,
                    };
                }

                const serialized = serializeSoundDesignSpec(mergedSoundDesign);
                if (serialized) {
                    updateData.soundDesignSpec = serialized;
                }
            } else {
                // If only voiceConfig or narration is provided without soundDesign
                if (config.voiceConfig || config.narration) {
                    const soundDesign: SoundDesignSpec = {};
                    if (config.voiceConfig) {
                        soundDesign.voiceLine = {
                            voiceConfig: config.voiceConfig,
                        };
                    }
                    if (config.narration) {
                        soundDesign.narration = config.narration;
                    }
                    const serialized = serializeSoundDesignSpec(soundDesign);
                    if (serialized) {
                        updateData.soundDesignSpec = serialized;
                    }
                }
            }

            await prisma.panel.update({
                where: { id: config.panelId },
                data: updateData,
            });
        }

        return successResponse({
            updated: configs.length,
            message: "Configs applied successfully"
        });

    } catch (error) {
        return handleApiError(error, "apply video config");
    }
}
