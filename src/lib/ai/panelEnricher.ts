/**
 * Panel Enricher
 * Generate richer shot/camera/staging/audio hints from textual panel context.
 */

import { parseAIResponse, clamp } from "./aiResponseParser";
import { getAnalysisConfig, getEffectiveModel, getAIConfig } from "@/lib/config/server";
import { unifiedAI } from "./unifiedClient";

export interface PanelEnrichment {
    shot?: {
        type?: string;
        size?: string;
        angle?: string | null;
        lens?: string;
        depth?: string;
    };
    camera?: {
        motion?: string;
        speed?: string;
        stability?: string;
        rhythmTagHint?: string | null;
    };
    staging?: {
        foreground?: string;
        midground?: string;
        background?: string;
        subjectPose?: string;
        microActions?: string;
    };
    lighting?: {
        time?: string;
        key?: string;
        fill?: string;
        rim?: string;
        tone?: string;
    };
    environment?: {
        props?: string;
        particles?: string;
        reflections?: string;
    };
    audio?: {
        bgmMoodHint?: string;
        ambience?: string;
        sfx?: Array<{
            type: string;
            triggerTime: number;
            intensity?: "low" | "medium" | "high";
            description?: string;
        }>;
    };
    transition?: {
        type?: string;
        note?: string;
    };
    durationHint?: {
        min?: number;
        max?: number;
        reason?: string;
    };
    style?: {
        tags?: string;
        referenceCue?: string;
    };
    reasoning?: string;
}

interface PanelContext {
    action: string;
    emotion?: string | null;
    dialogue?: string | null;
    sceneMood?: string | null;
    sceneSetting?: string | null;
    cameraType?: string | null;
    cameraAngle?: string | null;
    rhythmTag?: string | null;
    chainContext?: {
        isInChain: boolean;
        chainHeadIndex?: number;
        positionInChain: number;
        chainLength: number;
        chainTotalDuration: number;
        startTimeInChain?: number;
        chainHeadAction?: string | null;
    } | null;
}

function normalizeEnrichment(parsed: Partial<PanelEnrichment>): PanelEnrichment {
    const normalized: PanelEnrichment = {
        shot: parsed.shot || {},
        camera: parsed.camera || {},
        staging: parsed.staging || {},
        lighting: parsed.lighting || {},
        environment: parsed.environment || {},
        audio: parsed.audio || {},
        transition: parsed.transition || {},
        durationHint: parsed.durationHint || {},
        style: parsed.style || {},
        reasoning: typeof parsed.reasoning === "string" ? parsed.reasoning : undefined,
    };

    const duration = normalized.durationHint;
    if (duration) {
        if (typeof duration.min === "number") duration.min = clamp(duration.min, 2, 120);
        if (typeof duration.max === "number") duration.max = clamp(duration.max, 2, 120);
    }

    if (normalized.audio?.sfx && Array.isArray(normalized.audio.sfx)) {
        normalized.audio.sfx = normalized.audio.sfx
            .filter(sfx => sfx && typeof sfx.type === "string" && typeof sfx.triggerTime === "number")
            .map(sfx => ({
                type: sfx.type,
                triggerTime: clamp(sfx.triggerTime, 0, 240),
                intensity: sfx.intensity === "low" || sfx.intensity === "medium" || sfx.intensity === "high"
                    ? sfx.intensity
                    : undefined,
                description: typeof sfx.description === "string" ? sfx.description : undefined,
            }));
    }

    if (normalized.camera && normalized.camera.rhythmTagHint === undefined) {
        normalized.camera.rhythmTagHint = null;
    }

    // Ensure style tags is a string
    if (normalized.style && Array.isArray(normalized.style.tags)) {
        normalized.style.tags = (normalized.style.tags as unknown as string[]).join(", ");
    }

    return normalized;
}

function getEnrichmentModel(): string {
    const configModel = getAnalysisConfig().ai_analysis.enrich_panel.model;
    if (configModel) return configModel;
    try {
        return getEffectiveModel("video_perception", "text");
    } catch {
        // Fallback to default text model from config
        return getAIConfig().defaults.text;
    }
}

export async function enrichPanel(context: PanelContext): Promise<PanelEnrichment> {
    const cfg = getAnalysisConfig().ai_analysis.enrich_panel;
    const modelName = getEnrichmentModel();
    const temperature = typeof cfg.temperature === "number" ? cfg.temperature : 0.3;
    const responseMimeType = cfg.response_mime_type || "application/json";

    let chainInfo = "";
    if (context.chainContext?.isInChain) {
        const { chainHeadIndex, positionInChain, chainLength, chainTotalDuration, startTimeInChain, chainHeadAction } = context.chainContext;
        chainInfo = `
## 分镜链信息 (Actions Continuity Chain)
本分镜属于一个连续动作镜头链。
- 链首分镜编号: #${chainHeadIndex ?? "?"}
- 当前位置: ${positionInChain + 1}/${chainLength}
- 链总时长: ${chainTotalDuration}s
- 本分镜起始时刻: ${startTimeInChain ?? 0}s
- 链首核心动作: ${chainHeadAction || context.action}`;
    }

    const prompt = `你是一名电影分镜指导，请根据以下分镜文本补充镜头细节，让画面更丰满。使用中文简述，输出 JSON。
${chainInfo}

## 分镜信息
- 动作描述: ${context.action}
- 情绪: ${context.emotion || "未指定"}
- 对话: ${context.dialogue || "无"}
- 镜头类型: ${context.cameraType || "未指定"}
- 机位角度: ${context.cameraAngle || "未指定"}
- 节奏标签: ${context.rhythmTag || "未指定"}
- 场景氛围: ${context.sceneMood || "未指定"}
- 场景地点: ${context.sceneSetting || "未指定"}

## 输出要求
返回 JSON：
{
  "shot": { "type": "景别", "size": "特写/中景/远景", "angle": "机位", "lens": "镜头焦段/DOF", "depth": "景深层次" },
  "camera": { "motion": "zoom_in/pan_left/static...", "speed": "慢/中/快", "stability": "手持/稳", "rhythmTagHint": "slow/normal/fast/dramatic/pause|null" },
  "staging": { "foreground": "...", "midground": "...", "background": "...", "subjectPose": "...", "microActions": "手势/目光" },
  "lighting": { "time": "时段", "key": "主光", "fill": "辅光", "rim": "逆光边缘", "tone": "色调" },
  "environment": { "props": "...", "particles": "雨/尘/烟", "reflections": "屏幕/玻璃反射" },
  "audio": { "bgmMoodHint": "tense/sad/epic/calm/mysterious", "ambience": "...", "sfx": [{ "type": "whoosh/impact/door/footstep/...", "triggerTime": 1.2, "intensity": "low|medium|high", "description": "简述" }] },
  "transition": { "type": "cut/fade/dissolve/wipe", "note": "衔接说明" },
  "durationHint": { "min": 4, "max": 12, "reason": "慢节奏/情绪铺垫" },
  "style": { "tags": "电影感/颗粒/浅景深...", "referenceCue": "可选参考提示" },
  "reasoning": "简要思路"
}

只返回 JSON，不要其他文字。`;

    try {
        const response = await unifiedAI.models.generateContent({
            model: modelName,
            contents: [{ parts: [{ text: prompt }] }],
            config: {
                temperature,
                responseMimeType,
            }
        });

        const text = response.text || "";
        const parsed = parseAIResponse<Partial<PanelEnrichment>>(
            text,
            {},
            (val): val is Partial<PanelEnrichment> => typeof val === "object" && val !== null
        );

        return normalizeEnrichment(parsed);
    } catch (error) {
        console.error("Panel enrichment failed:", error);
        return {
            reasoning: `分镜扩写失败: ${error instanceof Error ? error.message : "未知错误"}`
        };
    }
}
