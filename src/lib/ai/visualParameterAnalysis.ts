import { unifiedAI } from "./unifiedClient";
import { getEffectiveModel } from "@/lib/config/server";
import { parseAIResponse, clamp, isValidEnum } from "./aiResponseParser";
import { logDirectorAudit } from "@/lib/audit/directorAudit";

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
    return getEffectiveModel("video_perception", "text");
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

    const prompt = `你是一位专业的动态漫画视频导演。分析这张分镜画面，推荐视频参数。

## 画面信息
- 动作描述: ${panelContext.action}
- 情绪: ${panelContext.emotion || "未指定"}
- 对话: ${panelContext.dialogue || "无"}
- 镜头类型: ${panelContext.cameraType || "未指定"}
- 场景氛围: ${panelContext.sceneMood || "未指定"}
- 场景地点: ${panelContext.sceneSetting || "未指定"}

## 分析任务
请分析画面内容，推荐以下视频参数：

1. **画面构图分析**:
   - 判断景别：特写/中景/远景
   - 判断机位角度：eye-level/high-angle/low-angle/dutch/bird-eye/worm-eye
   - 根据构图推荐 cameraAngle

2. **动作强度分析**:
   - 判断画面中的动作强度：静态/轻微/中等/激烈
   - 根据动作强度推荐 duration (2-8秒)
   - 根据动作类型推荐 cameraMotion (zoom_in/zoom_out/pan_left/pan_right/shake/static)
   - 根据节奏推荐 rhythmTag (slow/normal/fast/dramatic/pause)

3. **情绪氛围分析**:
   - 判断画面传达的情绪：平静/紧张/悲伤/兴奋/神秘
   - 影响 duration 和 transitionType

4. **画面元素识别**:
   - 人物数量、动作方向、场景类型
   - 这些信息影响 cameraMotion 和 duration

## 输出要求
返回 JSON 格式：
{
  "cameraMotion": "zoom_in" | "zoom_out" | "pan_left" | "pan_right" | "shake" | "static",
  "cameraAngle": "eye-level" | "high-angle" | "low-angle" | "dutch" | "bird-eye" | "worm-eye" | null,
  "duration": 数字 (2-8秒),
  "rhythmTag": "slow" | "normal" | "fast" | "dramatic" | "pause" | null,
  "transitionType": "cut" | "fade" | "dissolve" | "wipe",
  "confidence": 0.0-1.0 (置信度),
  "reasoning": "详细说明推理逻辑"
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

        const parsed = parseAIResponse<Partial<VisualVideoParams>>(
            text,
            {},
            (val): val is Partial<VisualVideoParams> => typeof val === 'object' && val !== null
        );

        const result = normalizeVisualVideoParams(parsed);
        const durationMs = performance.now() - startTime;

        // Audit Log
        if (episodeId) {
            logDirectorAudit({
                episodeId,
                panelId,
                type: "VideoDirector",
                action: "visual_analysis_video",
                input: { panelContext },
                output: result,
                metadata: {
                    confidence: result.confidence,
                    reasoning: result.reasoning,
                    durationMs: Math.round(durationMs),
                    model: modelName
                }
            });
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

    const prompt = `你是一位专业的动态漫画音频设计师。分析这张分镜画面，推荐音频参数。

## 画面信息
- 动作描述: ${panelContext.action}
- 情绪: ${panelContext.emotion || "未指定"}
- 对话: ${panelContext.dialogue || "无"}
- 场景氛围: ${panelContext.sceneMood || "未指定"}
- 场景地点: ${panelContext.sceneSetting || "未指定"}

## 分析任务
请分析画面内容，推荐以下音频参数：

1. **情绪识别**:
   - 判断画面传达的情绪：平静/紧张/悲伤/兴奋/神秘/史诗
   - 推荐 BGM mood: tense/sad/epic/calm/mysterious

2. **动作识别**:
   - 识别画面中的动作类型：战斗/冲击/移动/开门/爆炸等
   - 推荐 SFX 类型和触发点
   - 判断动作强度，推荐 SFX intensity: low/medium/high

3. **场景氛围**:
   - 分析场景的整体氛围
   - 影响 BGM 参数选择

## 输出要求
返回 JSON 格式：
{
  "bgmMood": "tense" | "sad" | "epic" | "calm" | "mysterious",
  "soundEffects": [
    {
      "type": "音效类型 (impact/explosion/whoosh/footstep/door等)",
      "triggerTime": 数字 (秒，相对于分镜开始),
      "intensity": "low" | "medium" | "high"
    }
  ],
  "confidence": 0.0-1.0 (置信度),
  "reasoning": "详细说明推理逻辑"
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

        const parsed = parseAIResponse<Partial<VisualAudioParams>>(
            text,
            {},
            (val): val is Partial<VisualAudioParams> => typeof val === 'object' && val !== null
        );

        const result = normalizeVisualAudioParams(parsed);
        const durationMs = performance.now() - startTime;

        // Audit Log
        if (episodeId) {
            logDirectorAudit({
                episodeId,
                panelId,
                type: "AudioDirector",
                action: "visual_analysis_audio",
                input: { panelContext },
                output: result,
                metadata: {
                    confidence: result.confidence,
                    reasoning: result.reasoning,
                    durationMs: Math.round(durationMs),
                    model: modelName
                }
            });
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

    const prompt = `你是一位专业的动态漫画视频导演兼音频设计师。分析这张分镜画面，分别给出视频与音频参数。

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
    "duration": 数字 (2-8秒),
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
            logDirectorAudit({
                episodeId,
                panelId,
                type: "Director",
                action: "visual_analysis_combined",
                input: { panelContext },
                output: sortedResult,
                metadata: {
                    videoConfidence: video.confidence,
                    audioConfidence: audio.confidence,
                    durationMs: Math.round(durationMs),
                    model: modelName
                }
            });
        }

        return sortedResult;
    } catch (error) {
        console.error("Combined visual parameter analysis failed:", error);
        const fallbackVideo = normalizeVisualVideoParams({});
        const fallbackAudio = normalizeVisualAudioParams({});
        return { video: fallbackVideo, audio: fallbackAudio };
    }
}
