import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { getProjectId, handleApiError, successResponse, notFoundResponse } from "@/lib/apiUtils";
import { getGeminiClient, MODEL_CONFIG } from "@/lib/geminiConfig";

interface VideoDirectorConfig {
    panelId: string;
    duration: number;
    cameraMotion: string;
    transitionType: string;
    sfxSuggestions: string[];
    bgmMood: string;
    reasoning: string;
}

interface PanelAnalysisInput {
    id: string;
    order: number;
    action: string;
    emotion: string | null;
    dialogue: string | null;
    actionSemantic: string | null;
}

// POST /api/projects/[id]/video/analyze
// Analyze all panels and suggest video configurations using AI
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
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

        // Build context for AI
        const panelsData = project.panels.map((p: PanelAnalysisInput, index: number) => ({
            ...p,
            prevAction: index > 0 ? project.panels[index - 1].action : null,
            nextAction: index < project.panels.length - 1 ? project.panels[index + 1].action : null,
        }));

        const sceneMood = project.story?.scenes?.[0]?.mood || "neutral";

        // AI Analysis
        const client = getGeminiClient();
        const configs: VideoDirectorConfig[] = [];

        // Process in batches to avoid token limits
        const batchSize = 5;
        for (let i = 0; i < panelsData.length; i += batchSize) {
            const batch = panelsData.slice(i, i + batchSize);

            const prompt = `你是一位专业的动态漫画视频导演。分析以下分镜，为每个分镜提供视频配置建议。

## 场景氛围
${sceneMood}

## 分镜列表
${batch.map((p, idx) => `
### 分镜 ${p.order}
- 动作: ${p.action}
- 情绪: ${p.emotion || "未指定"}
- 对话: ${p.dialogue || "无"}
- 动作语义: ${p.actionSemantic || "未分析"}
- 前一帧动作: ${p.prevAction || "无"}
- 后一帧动作: ${p.nextAction || "无"}
`).join("\n")}

## 输出要求
返回 JSON 数组，每个元素对应一个分镜:
[
  {
    "order": 1,
    "duration": 5,         // 2-8秒，高强度动作用2-3秒，情绪场景5-7秒
    "cameraMotion": "zoom_in",  // zoom_in | zoom_out | pan_left | pan_right | shake | static
    "transitionType": "cut",    // cut | fade | dissolve | wipe
    "sfxSuggestions": ["whoosh", "impact"], // 推荐音效类型
    "bgmMood": "tense",    // tense | sad | epic | calm | mysterious
    "reasoning": "简短说明推理逻辑"
  }
]

只返回 JSON，不要其他文字。`;

            try {
                const response = await client.models.generateContent({
                    model: MODEL_CONFIG.storyParse,
                    contents: [{ role: "user", parts: [{ text: prompt }] }],
                    config: {
                        temperature: 0.3,
                        responseMimeType: "application/json"
                    }
                });

                const text = response.text || "";
                const jsonMatch = text.match(/\[[\s\S]*\]/);
                if (jsonMatch) {
                    const batchConfigs = JSON.parse(jsonMatch[0]) as Array<{
                        order: number;
                        duration: number;
                        cameraMotion: string;
                        transitionType: string;
                        sfxSuggestions: string[];
                        bgmMood: string;
                        reasoning: string;
                    }>;

                    for (const config of batchConfigs) {
                        const panel = batch.find(p => p.order === config.order);
                        if (panel) {
                            configs.push({
                                panelId: panel.id,
                                duration: config.duration || 5,
                                cameraMotion: config.cameraMotion || "static",
                                transitionType: config.transitionType || "cut",
                                sfxSuggestions: config.sfxSuggestions || [],
                                bgmMood: config.bgmMood || "calm",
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
                        sfxSuggestions: [],
                        bgmMood: "calm",
                        reasoning: "默认配置"
                    });
                }
            }
        }

        return successResponse({
            configs,
            totalPanels: project.panels.length,
            message: "Analysis complete"
        });

    } catch (error) {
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

        // Update each panel with video config
        for (const config of configs) {
            await prisma.panel.update({
                where: { id: config.panelId },
                data: {
                    videoDuration: config.duration,
                    cameraMotion: config.cameraMotion,
                    transitionType: config.transitionType,
                    sfxType: config.sfxSuggestions?.[0] || null,
                    bgmMood: config.bgmMood,
                }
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
