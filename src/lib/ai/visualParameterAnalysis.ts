import { unifiedAI } from "./unifiedClient";
import { getEffectiveModel, getAnalysisConfig } from "@/lib/config/server";
import { parseAIResponse, clamp, isValidEnum } from "./aiResponseParser";
import { logDirectorAudit } from "@/lib/audit/directorAudit";
import { getTemplate, buildPrompt } from "./story/templateUtils";

export interface VisualVideoParams {
    cameraMotion?: string;
    cameraAngle?: string | null;
    duration?: number;
    rhythmTag?: string | null;
    transitionType?: string;
    confidence: number;
    reasoning: string;
}

export interface VisualAudioParams {
    bgmMood?: string;
    soundEffects?: Array<{
        type: string;
        triggerTime: number;
        intensity?: "low" | "medium" | "high";
    }>;
    confidence: number;
    reasoning: string;
}

export interface CombinedVisualParams {
    video: VisualVideoParams;
    audio: VisualAudioParams;
}

interface PanelContext {
    action: string;
    emotion: string | null;
    dialogue: string | null;
    cameraType: string | null;
    sceneMood: string | null;
    sceneSetting: string | null;
}

function normalizeVisualVideoParams(parsed: Partial<VisualVideoParams>): VisualVideoParams {
    const validCameraMotions = ["zoom_in", "zoom_out", "pan_left", "pan_right", "shake", "static"] as const;
    const validCameraAngles = ["eye-level", "high-angle", "low-angle", "dutch", "bird-eye", "worm-eye"] as const;
    const validRhythmTags = ["slow", "normal", "fast", "dramatic", "pause"] as const;
    const validTransitionTypes = ["cut", "fade", "dissolve", "wipe"] as const;

    return {
        cameraMotion: isValidEnum(parsed.cameraMotion, validCameraMotions)
            ? parsed.cameraMotion
            : "static",
        cameraAngle: parsed.cameraAngle === null || isValidEnum(parsed.cameraAngle, validCameraAngles)
            ? parsed.cameraAngle || null
            : null,
        duration: parsed.duration ? clamp(parsed.duration, 2, 30) : undefined,
        rhythmTag: parsed.rhythmTag === null || isValidEnum(parsed.rhythmTag, validRhythmTags)
            ? parsed.rhythmTag || null
            : null,
        transitionType: isValidEnum(parsed.transitionType, validTransitionTypes)
            ? parsed.transitionType
            : "cut",
        confidence: clamp(parsed.confidence ?? 0.7, 0.0, 1.0),
        reasoning: typeof parsed.reasoning === 'string' ? parsed.reasoning : "视觉分析解析失败，使用默认值"
    };
}

function normalizeVisualAudioParams(parsed: Partial<VisualAudioParams>): VisualAudioParams {
    const validBGMMoods = ["tense", "sad", "epic", "calm", "mysterious"] as const;

    return {
        bgmMood: isValidEnum(parsed.bgmMood, validBGMMoods)
            ? parsed.bgmMood
            : "calm",
        soundEffects: Array.isArray(parsed.soundEffects) ? parsed.soundEffects : undefined,
        confidence: clamp(parsed.confidence ?? 0.7, 0.0, 1.0),
        reasoning: typeof parsed.reasoning === 'string' ? parsed.reasoning : "视觉分析解析失败，使用默认值"
    };
}

function getVideoPerceptionModel(): string {
    return getEffectiveModel("video_perception");
}

/**
 * Analyze image for video parameters
 */
export async function analyzeImageForVideoParams(
    imageData: string,
    panelContext: PanelContext,
    imageMimeType?: string,
    episodeId?: string,
    panelId?: string
): Promise<VisualVideoParams> {
    const modelName = getVideoPerceptionModel();

    const template = await getTemplate('visualVideoAnalysis');
    const prompt = buildPrompt(template, {
        action: panelContext.action,
        emotion: panelContext.emotion || "未指定",
        dialogue: panelContext.dialogue || "无",
        cameraType: panelContext.cameraType || "未指定",
        sceneMood: panelContext.sceneMood || "未指定",
        sceneSetting: panelContext.sceneSetting || "未指定"
    });

    const startTime = performance.now();
    try {
        const response = await unifiedAI.models.generateContent({
            model: modelName,
            contents: [{
                parts: [
                    { text: prompt },
                    {
                        inlineData: {
                            mimeType: imageMimeType || "image/png",
                            data: imageData
                        }
                    }
                ]
            }],
            config: {
                temperature: 0.3,
                responseMimeType: "application/json"
            }
        });

        const text = response.text || "";

        const parsed = parseAIResponse<Partial<VisualVideoParams>>(
            text,
            {},
            (val): val is Partial<VisualVideoParams> => typeof val === 'object' && val !== null
        );

        const result = normalizeVisualVideoParams(parsed);
        const durationMs = performance.now() - startTime;

        // Audit Log
        if (episodeId) {
            const { videoAudit } = await import("@/lib/audit/auditHelper");
            videoAudit.log(
                "visual_analysis_video",
                episodeId,
                startTime,
                { panelContext },
                result,
                {
                    model: modelName,
                    confidence: result.confidence,
                    reasoning: result.reasoning
                },
                panelId
            );
        }

        return result;
    } catch (error) {
        console.error("Visual video parameter analysis failed:", error);
        return {
            confidence: 0.0,
            reasoning: `视觉分析失败: ${error instanceof Error ? error.message : "未知错误"}`
        };
    }
}

/**
 * Analyze image for audio parameters
 */
export async function analyzeImageForAudioParams(
    imageData: string,
    panelContext: PanelContext,
    imageMimeType?: string,
    episodeId?: string,
    panelId?: string
): Promise<VisualAudioParams> {
    const modelName = getVideoPerceptionModel();

    const template = await getTemplate('visualAudioAnalysis');
    const prompt = buildPrompt(template, {
        action: panelContext.action,
        emotion: panelContext.emotion || "未指定",
        dialogue: panelContext.dialogue || "无",
        sceneMood: panelContext.sceneMood || "未指定",
        sceneSetting: panelContext.sceneSetting || "未指定"
    });

    const startTime = performance.now();
    try {
        const response = await unifiedAI.models.generateContent({
            model: modelName,
            contents: [{
                parts: [
                    { text: prompt },
                    {
                        inlineData: {
                            mimeType: imageMimeType || "image/png",
                            data: imageData
                        }
                    }
                ]
            }],
            config: {
                temperature: 0.3,
                responseMimeType: "application/json"
            }
        });

        const text = response.text || "";

        const parsed = parseAIResponse<Partial<VisualAudioParams>>(
            text,
            {},
            (val): val is Partial<VisualAudioParams> => typeof val === 'object' && val !== null
        );

        const result = normalizeVisualAudioParams(parsed);
        const durationMs = performance.now() - startTime;

        // Audit Log
        if (episodeId) {
            const { audioAudit } = await import("@/lib/audit/auditHelper");
            audioAudit.log(
                "visual_analysis_audio",
                episodeId,
                startTime,
                { panelContext },
                result,
                {
                    model: modelName,
                    confidence: result.confidence,
                    reasoning: result.reasoning
                },
                panelId
            );
        }

        return result;
    } catch (error) {
        console.error("Visual audio parameter analysis failed:", error);
        return {
            confidence: 0.0,
            reasoning: `视觉分析失败: ${error instanceof Error ? error.message : "未知错误"}`
        };
    }
}

/**
 * Analyze image once for both video and audio parameters
 */
export async function analyzeImageForVideoAndAudioParams(
    imageData: string,
    panelContext: PanelContext,
    imageMimeType?: string,
    episodeId?: string,
    panelId?: string
): Promise<CombinedVisualParams> {
    const modelName = getVideoPerceptionModel();

    // 获取配置的面板时长约束（默认15s）
    const analysisConfig = getAnalysisConfig();
    const configuredMaxDuration = analysisConfig.ai_analysis.max_panel_duration || 15;
    const maxTargetDuration = Math.max(1, configuredMaxDuration);
    const minTargetDuration = Math.min(10, maxTargetDuration);

    const prompt = `
你是一个专业的影视视听分析专家。你需要详细分析这两张连拍的关键帧图片，提取出高质量的视频生成和音效设计参数。

## 画面信息
- 动作描述: ${panelContext.action}
- 情绪: ${panelContext.emotion || "未指定"}
- 对话: ${panelContext.dialogue || "无"}
- 镜头类型: ${panelContext.cameraType || "未指定"}
- 场景氛围: ${panelContext.sceneMood || "未指定"}
- 场景地点: ${panelContext.sceneSetting || "未指定"}

## 输出要求
返回 JSON：
{
  "video": {
    "cameraMotion": "zoom_in|zoom_out|pan_left|pan_right|shake|static",
    "cameraAngle": "eye-level|high-angle|low-angle|dutch|bird-eye|worm-eye|null",
    "duration": 数字 (${minTargetDuration}-${maxTargetDuration}秒),
    "rhythmTag": "slow|normal|fast|dramatic|pause|null",
    "transitionType": "cut|fade|dissolve|wipe",
    "confidence": 0.0-1.0,
    "reasoning": "..."
  },
  "audio": {
    "bgmMood": "tense|sad|epic|calm|mysterious",
    "soundEffects": [{ "type": "impact|explosion|whoosh|footstep|door|...", "triggerTime": 数字, "intensity": "low|medium|high" }],
    "confidence": 0.0-1.0,
    "reasoning": "..."
  }
}

只返回 JSON，不要其他文字。`;

    const startTime = performance.now();
    try {
        const response = await unifiedAI.models.generateContent({
            model: modelName,
            contents: [{
                parts: [
                    { text: prompt },
                    {
                        inlineData: {
                            mimeType: imageMimeType || "image/png",
                            data: imageData
                        }
                    }
                ]
            }],
            config: {
                temperature: 0.3,
                responseMimeType: "application/json"
            }
        });

        const text = response.text || "";
        const parsed = parseAIResponse<Partial<CombinedVisualParams>>(
            text,
            {},
            (val): val is Partial<CombinedVisualParams> => typeof val === 'object' && val !== null
        );

        const video = normalizeVisualVideoParams((parsed as CombinedVisualParams | { video?: Partial<VisualVideoParams> }).video || (parsed as Partial<VisualVideoParams>));
        const audio = normalizeVisualAudioParams((parsed as CombinedVisualParams | { audio?: Partial<VisualAudioParams> }).audio || (parsed as Partial<VisualAudioParams>));

        const sortedResult = { video, audio };
        const durationMs = performance.now() - startTime;

        // Audit Log
        if (episodeId) {
            const { videoAudit } = await import("@/lib/audit/auditHelper");
            videoAudit.log(
                "visual_analysis_combined",
                episodeId,
                startTime,
                { panelContext },
                sortedResult,
                {
                    model: modelName,
                    videoConfidence: video.confidence,
                    audioConfidence: audio.confidence
                },
                panelId
            );
        }

        return sortedResult;
    } catch (error) {
        console.error("Combined visual parameter analysis failed:", error);
        const fallbackVideo = normalizeVisualVideoParams({});
        const fallbackAudio = normalizeVisualAudioParams({});
        return { video: fallbackVideo, audio: fallbackAudio };
    }
}
