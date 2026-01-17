/**
 * Panel Enricher
 * Generate richer shot/camera/staging/audio hints from textual panel context.
 */

import { parseAIResponse, clamp } from "./aiResponseParser";
import { getAnalysisConfig, getEffectiveModel, getAIConfig } from "@/lib/config/server";
import { unifiedAI } from "./unifiedClient";
import { getTemplate, buildPrompt } from "./story/templateUtils";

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

    const template = await getTemplate('panelEnricher');
    const prompt = buildPrompt(template, {
        action: context.action,
        emotion: context.emotion || "未指定",
        dialogue: context.dialogue || "无",
        cameraType: context.cameraType || "未指定",
        cameraAngle: context.cameraAngle || "未指定",
        rhythmTag: context.rhythmTag || "未指定",
        sceneMood: context.sceneMood || "未指定",
        sceneSetting: context.sceneSetting || "未指定"
    });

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
