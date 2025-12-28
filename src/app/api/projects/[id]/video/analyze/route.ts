import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { getProjectId, handleApiError, successResponse, notFoundResponse } from "@/lib/apiUtils";
import { getGeminiClient, MODEL_CONFIG } from "@/lib/geminiConfig";
import type { SoundDesignSpec, SoundEffectTrigger, BGMPlan } from "@/types/project";
import { serializeSoundDesignSpec, isValidBGMMood, getBPMRangeForMood, SOUND_EFFECT_TYPES, type BGMMood, type SoundEffectType } from "@/lib/soundDesign";
import { emitTaskUpdate } from "@/lib/socket";

interface VideoDirectorConfig {
    panelId: string;
    duration: number;
    cameraMotion: string;
    transitionType: string;
    bgmMood: string;
    // Sound design parameters
    soundDesign?: {
        soundEffects?: Array<{
            type: string;
            triggerTime: number;
            intensity?: "low" | "medium" | "high";
            description?: string;
        }>;
        bgm?: {
            mood: string;
            bpmRange?: [number, number];
            entryPoint?: number;
            climaxPoint?: number;
            fadeIn?: boolean;
            fadeOut?: boolean;
        };
    };
    reasoning: string;
}

interface PanelAnalysisInput {
    id: string;
    order: number;
    action: string;
    emotion: string | null;
    dialogue: string | null;
    actionSemantic: string | null;
    cameraType: string | null;
    sceneMood: string | null;
    sceneSetting: string | null;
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
        transitionType: string | null;
        // bgmMood is deprecated - use soundDesignSpec instead
    } | null;
    soundDesignSpec?: string | null; // Current sound design spec
}

// POST /api/projects/[id]/video/analyze
// Analyze all panels and suggest video configurations using AI
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    let taskId: string | undefined;

    try {
        const projectId = await getProjectId(params);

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
                        sceneId: true,
                        videoDuration: true,
                        cameraMotion: true,
                        transitionType: true,
                        soundDesignSpec: true,
                        // bgmMood and sfxType are deprecated - not needed
                    }
                },
                characters: {
                    select: {
                        id: true,
                        name: true,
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

        if (project.panels.length === 0) {
            return successResponse({ configs: [], message: "No panels to analyze" });
        }

        // Build enhanced context for AI analysis
        const panelsData: PanelAnalysisInput[] = project.panels.map((p, index) => {
            const prevPanel = index > 0 ? project.panels[index - 1] : null;
            const nextPanel = index < project.panels.length - 1 ? project.panels[index + 1] : null;

            // Find scene for this panel
            const scene = project.story?.scenes?.find(s =>
                project.panels.find(panel => panel.sceneId === s.id && panel.id === p.id)
            ) || project.story?.scenes?.[0];

            return {
                id: p.id,
                order: p.order,
                action: p.action,
                emotion: p.emotion,
                dialogue: p.dialogue,
                actionSemantic: p.actionSemantic,
                cameraType: p.cameraType,
                sceneMood: scene?.mood || null,
                sceneSetting: scene?.setting || null,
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
                    transitionType: p.transitionType,
                    // bgmMood is deprecated - use soundDesignSpec instead
                },
                soundDesignSpec: p.soundDesignSpec,
            };
        });

        // Create Task Record (RUNNING)
        try {
            const task = await prisma.asyncTask.create({
                data: {
                    projectId,
                    type: 'AI_ANALYSIS',
                    status: 'RUNNING',
                    metadata: JSON.stringify({
                        target: 'video_director',
                        panelCount: panelsData.length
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
     - fadeOut: 根据是否为场景结束决定（通常 false，除非是最后一个分镜）

6. **上下文连贯性**:
   - 考虑前一帧的 cameraMotion 和 transitionType
   - 避免突然的镜头切换（如从 shake 直接到 static）
   - 保持节奏感：快慢交替

## 分镜列表
${batch.map((p) => {
                const actionSemantic = p.actionSemantic ? (() => {
                    try {
                        return JSON.parse(p.actionSemantic);
                    } catch {
                        return null;
                    }
                })() : null;

                return `
### 分镜 ${p.order}
- **动作**: ${p.action}
- **情绪**: ${p.emotion || "未指定"}
- **对话**: ${p.dialogue || "无"}
- **镜头类型**: ${p.cameraType || "未指定"}
- **场景氛围**: ${p.sceneMood || "未指定"}
- **场景地点**: ${p.sceneSetting || "未指定"}
- **动作语义**: ${actionSemantic ? `强度=${actionSemantic.intensity}, 类别=${actionSemantic.category}, 阶段=${actionSemantic.phase}` : "未分析"}
- **前一帧**: ${p.prevPanel ? `动作="${p.prevPanel.action}", 情绪=${p.prevPanel.emotion || "无"}, 镜头=${p.prevPanel.cameraMotion || "无"}, 转场=${p.prevPanel.transitionType || "无"}` : "无（第一帧）"}
- **后一帧**: ${p.nextPanel ? `动作="${p.nextPanel.action}", 情绪=${p.nextPanel.emotion || "无"}` : "无（最后一帧）"}
- **当前配置**: ${p.currentConfig ? `时长=${p.currentConfig.duration || "无"}s, 镜头=${p.currentConfig.cameraMotion || "无"}, 转场=${p.currentConfig.transitionType || "无"}` : "无"}
- **声音设计**: ${p.soundDesignSpec ? "已配置" : "未配置"}
`;
            }).join("\n")}

## 输出要求
返回 JSON 数组，每个元素对应一个分镜:
[
  {
    "order": 1,
    "duration": 5,         // 2-8秒，根据动作强度和情绪调整
    "cameraMotion": "zoom_in",  // zoom_in | zoom_out | pan_left | pan_right | shake | static
    "transitionType": "cut",    // cut | fade | dissolve | wipe
    "bgmMood": "tense",    // tense | sad | epic | calm | mysterious
    "soundDesign": {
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
        "fadeOut": false
      }
    },
    "reasoning": "详细说明推理逻辑，包括：为什么选择这个时长、镜头运动的原因、转场选择的考虑、BGM选择的依据、音效触发点的理由"
  }
]

重要提示：
- 确保转场效果与前一帧连贯
- 考虑整体节奏，避免所有分镜都用相同参数
- 根据动作语义的 intensity 调整 duration 和 cameraMotion
- 场景切换时使用 fade 或 dissolve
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
                // Try to parse directly first (if responseMimeType worked)
                let batchConfigs: Array<{
                    order: number;
                    duration: number;
                    cameraMotion: string;
                    transitionType: string;
                    bgmMood: string;
                    soundDesign?: {
                        soundEffects?: Array<{
                            type: string;
                            triggerTime: number;
                            intensity?: "low" | "medium" | "high";
                            description?: string;
                        }>;
                        bgm?: {
                            mood: string;
                            bpmRange?: [number, number];
                            entryPoint?: number;
                            climaxPoint?: number;
                            fadeIn?: boolean;
                            fadeOut?: boolean;
                        };
                    };
                    reasoning: string;
                    // Legacy field (ignored but kept for backward compatibility)
                    sfxSuggestions?: string[];
                }> = [];

                try {
                    const parsed = JSON.parse(text);
                    batchConfigs = Array.isArray(parsed) ? parsed : [];
                } catch {
                    // Fallback: try to extract JSON from text
                    const jsonMatch = text.match(/\[[\s\S]*\]/);
                    if (jsonMatch) {
                        try {
                            batchConfigs = JSON.parse(jsonMatch[0]);
                        } catch {
                            console.error("Failed to parse JSON from extracted match");
                        }
                    }
                }

                if (batchConfigs.length > 0) {
                    for (const config of batchConfigs) {
                        const panel = batch.find(p => p.order === config.order);
                        if (panel) {
                            // Validate and optimize parameters
                            const validatedDuration = Math.max(2, Math.min(8, config.duration || 5));
                            const validatedCameraMotion = ["zoom_in", "zoom_out", "pan_left", "pan_right", "shake", "static"].includes(config.cameraMotion)
                                ? config.cameraMotion
                                : "static";
                            const validatedTransition = ["cut", "fade", "dissolve", "wipe"].includes(config.transitionType)
                                ? config.transitionType
                                : "cut";
                            const validatedBgmMood: BGMMood = isValidBGMMood(config.bgmMood)
                                ? config.bgmMood as BGMMood
                                : "calm";

                            // Check for parameter conflicts and optimize
                            let optimizedTransition = validatedTransition;
                            if (panel.prevPanel) {
                                // Avoid jarring transitions
                                if (panel.prevPanel.transitionType === "fade" && validatedTransition === "cut") {
                                    // If previous was fade, current should be fade or dissolve
                                    optimizedTransition = "fade";
                                }
                                // If previous camera was shake, avoid static immediately after
                                if (panel.prevPanel.cameraMotion === "shake" && validatedCameraMotion === "static") {
                                    // Keep some motion
                                    optimizedTransition = validatedTransition;
                                }
                            }

                            // Validate and process sound design
                            const soundDesign: SoundDesignSpec = {};

                            // Process sound effects
                            if (config.soundDesign?.soundEffects && Array.isArray(config.soundDesign.soundEffects)) {
                                const validSoundEffects: SoundEffectTrigger[] = config.soundDesign.soundEffects
                                    .filter((sfx): sfx is SoundEffectTrigger =>
                                        typeof sfx === 'object' &&
                                        sfx !== null &&
                                        'type' in sfx &&
                                        'triggerTime' in sfx &&
                                        typeof sfx.triggerTime === "number" &&
                                        SOUND_EFFECT_TYPES.includes(sfx.type as SoundEffectType)
                                    )
                                    .map((sfx) => ({
                                        type: sfx.type as SoundEffectType,
                                        triggerTime: Math.max(0, Math.min(validatedDuration, sfx.triggerTime || 0)),
                                        intensity: (["low", "medium", "high"] as const).includes(sfx.intensity as "low" | "medium" | "high")
                                            ? sfx.intensity as "low" | "medium" | "high"
                                            : "medium",
                                        description: sfx.description,
                                    }));
                                if (validSoundEffects.length > 0) {
                                    soundDesign.soundEffects = validSoundEffects;
                                }
                            }

                            // Process BGM plan
                            if (config.soundDesign?.bgm) {
                                const bgm = config.soundDesign.bgm;
                                const validBgmMood: BGMMood = isValidBGMMood(bgm.mood) ? bgm.mood : validatedBgmMood as BGMMood;

                                // Validate and clamp BPM range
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
                                        ? Math.max(0, Math.min(validatedDuration, bgm.entryPoint))
                                        : 0,
                                    climaxPoint: typeof bgm.climaxPoint === "number"
                                        ? Math.max(0, Math.min(validatedDuration, bgm.climaxPoint))
                                        : validatedDuration * 0.6,
                                    fadeIn: typeof bgm.fadeIn === "boolean" ? bgm.fadeIn : true,
                                    fadeOut: typeof bgm.fadeOut === "boolean" ? bgm.fadeOut : false,
                                };
                                soundDesign.bgm = bgmPlan;
                            }

                            configs.push({
                                panelId: panel.id,
                                duration: validatedDuration,
                                cameraMotion: validatedCameraMotion,
                                transitionType: optimizedTransition,
                                bgmMood: validatedBgmMood,
                                soundDesign: Object.keys(soundDesign).length > 0 ? soundDesign : undefined,
                                reasoning: config.reasoning || ""
                            });
                        }
                    }
                }
            } catch (batchError) {
                console.error("AI analysis batch error:", batchError);
                // Fill with defaults for this batch
                for (const panel of batch) {
                    configs.push({
                        panelId: panel.id,
                        duration: 5,
                        cameraMotion: "static",
                        transitionType: "cut",
                        bgmMood: "calm",
                        soundDesign: undefined,
                        reasoning: "默认配置"
                    });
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
        }

        return successResponse({
            configs,
            totalPanels: project.panels.length,
            message: "Analysis complete"
        });

    } catch (error) {
        // Update task failure
        if (taskId) {
            await prisma.asyncTask.update({
                where: { id: taskId },
                data: {
                    status: "FAILED",
                    error: error instanceof Error ? error.message : "Unknown error",
                    progress: 100
                }
            }).catch(console.error);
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
                videoDuration: number;
                cameraMotion: string;
                transitionType: string;
                soundDesignSpec?: string;
            } = {
                videoDuration: config.duration,
                cameraMotion: config.cameraMotion,
                transitionType: config.transitionType,
            };

            // Update sound design spec if provided
            if (config.soundDesign) {
                const serialized = serializeSoundDesignSpec(config.soundDesign);
                if (serialized) {
                    updateData.soundDesignSpec = serialized;
                }
            }

            await prisma.panel.update({
                where: { id: config.panelId },
                data: updateData,
            });
        }

        return successResponse({
            updated: configs.length,
            message: "Video configs applied"
        });

    } catch (error) {
        return handleApiError(error, "apply video config");
    }
}
