/**
 * Shot Timeline Planner
 * AI-driven generation of Shot Timeline plans for panels
 */

import { getEffectiveModel } from "@/lib/config/server";
import { getModelsConfig } from "@/lib/config/loader";
import { unifiedAI } from "./unifiedClient";
import { parseAIResponse } from "./aiResponseParser";
import { normalizePhase } from "@/lib/video/utils/phaseNormalizer";
import { buildShotTimelinePrompt, buildBatchShotTimelinePrompt } from "./prompts/shotTimelinePrompts";

import type { ShotTimelinePlan, ShotTimelinePhase } from "@/types/keyframes";

export interface ShotTimelineInput {
    action: string;
    sceneDescription?: string | null;
    emotion?: string | null;
    mood?: string | null;
    cameraMotion?: string | null;
    cameraType?: string | null;
    focalLength?: string | null;
    /** 首帧静态画面描述，用于对齐 Phase 1 初始状态 */
    startFrameDescription?: string | null;
    dialogue?: string | null;
    narration?: string | null;
    duration: number;
    visualEnrichment?: Record<string, unknown> | null;
    previousPanelContext?: {
        action?: string;
        emotion?: string | null;
        cameraMotion?: string | null;
        transitionType?: string | null;
    } | null;
    dryRun?: boolean;
    model?: string;
}

/**
 * Generate Shot Timeline plan using AI analysis
 */
export async function generateShotTimelinePlan(
    input: ShotTimelineInput
): Promise<ShotTimelinePlan> {
    const modelName = input.model || getEffectiveModel("shot_timeline_analysis", "text");

    const prompt = buildShotTimelinePrompt(input);

    if (input.dryRun) {

        return {
            prompt,
            model: modelName,
            config: {
                temperature: 0.85,
                responseMimeType: "application/json",
            },
            inputs: input,
        } as unknown as ShotTimelinePlan;
    }

    const maxOutputTokens = getModelMaxOutputTokens(modelName, 20480);

    try {
        const response = await unifiedAI.models.generateContent({
            model: modelName,
            contents: [{ parts: [{ text: prompt }] }],
            config: {
                temperature: 0.85,
                responseMimeType: "application/json",
                maxOutputTokens,
                safetySettings: [
                    { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
                    { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
                    { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
                    { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
                    { category: "HARM_CATEGORY_CIVIC_INTEGRITY", threshold: "BLOCK_NONE" }
                ],
            }
        });

        const text = response.text || "";

        // Check for MAX_TOKENS finishReason (response was truncated)
        const finishReason = response.candidates?.[0]?.finishReason;
        if (finishReason === "MAX_TOKENS") {
            const usageMetadata = response.usageMetadata;
            const errorMessage = `AI response was truncated due to MAX_TOKENS limit. ` +
                `Current maxOutputTokens: ${maxOutputTokens}. ` +
                `Response length: ${text.length} characters. ` +
                (usageMetadata ? `Tokens used: ${JSON.stringify(usageMetadata)}. ` : "") +
                `Please increase maxOutputTokens or simplify the prompt. ` +
                `Response preview: ${text.substring(0, 500)}...`;

            console.error("[ShotTimeline] MAX_TOKENS truncation detected", {
                model: modelName,
                maxOutputTokens,
                responseLength: text.length,
                finishReason,
                usageMetadata,
                responsePreview: text.substring(0, 1000),
            });

            throw new Error(errorMessage);
        }

        // Log raw response for debugging (truncated if too long)
        if (!text.trim()) {
            const finishReasonInfo = finishReason ? ` FinishReason: ${finishReason}.` : "";
            console.error("[ShotTimeline] AI returned empty response text", {
                model: modelName,
                finishReason,
                usageMetadata: response.usageMetadata,
            });
            throw new Error(`AI returned empty response text.${finishReasonInfo}`);
        }

        // Try to parse and validate
        let parsed: ShotTimelinePlan;
        try {
            parsed = parseAIResponse<ShotTimelinePlan>(
                text,
                { phaseCount: 0, phases: [] },
                (val): val is ShotTimelinePlan => {
                    return (
                        typeof val === "object" &&
                        val !== null &&
                        typeof (val as ShotTimelinePlan).phaseCount === "number" &&
                        Array.isArray((val as ShotTimelinePlan).phases)
                    );
                }
            );
        } catch (parseError) {
            console.error("[ShotTimeline] Failed to parse AI response:", {
                error: parseError,
                responsePreview: text.substring(0, 500),
                actionPreview: input.action.substring(0, 100)
            });
            throw new Error(
                `Failed to parse AI response: ${parseError instanceof Error ? parseError.message : String(parseError)}. ` +
                `Response preview: ${text.substring(0, 200)}...`
            );
        }

        // Validate phases - must not be empty
        if (!parsed.phases || parsed.phases.length === 0) {
            // Log detailed diagnostic information
            const usageMetadata = response.usageMetadata;
            console.error("[ShotTimeline] AI returned empty phases array", {
                model: modelName,
                maxOutputTokens,
                finishReason,
                usageMetadata,
                action: input.action.substring(0, 200),
                sceneDescription: input.sceneDescription,
                duration: input.duration,
                parsedPhaseCount: parsed.phaseCount,
                parsedPhasesLength: parsed.phases?.length || 0,
                responseLength: text.length,
                rawResponsePreview: text.substring(0, 1000),
                hasPhasesField: 'phases' in parsed,
                phasesType: typeof parsed.phases,
                parsedKeys: Object.keys(parsed)
            });

            const errorMessage = `AI returned empty phases array for action: "${input.action.substring(0, 100)}...". ` +
                `Parsed phaseCount: ${parsed.phaseCount}, phases length: ${parsed.phases?.length || 0}. ` +
                `This indicates the AI model failed to generate a valid shot timeline plan. ` +
                (finishReason ? `FinishReason: ${finishReason}. ` : "") +
                (usageMetadata ? `Tokens used: ${JSON.stringify(usageMetadata)}. ` : "") +
                `Response length: ${text.length} characters. ` +
                `Raw response preview: ${text.substring(0, 300)}...`;

            throw new Error(errorMessage);
        }

        return validateAndNormalizePlan(parsed, input.duration);
    } catch (error) {
        console.error("[ShotTimeline] Generation failed:", error);
        // Throw error instead of returning fallback plan
        throw error;
    }
}

/**
 * Generate Shot Timeline plans for multiple panels in a single batch
 */
export async function generateShotTimelinePlansBatch(
    inputs: ShotTimelineInput[]
): Promise<Map<number, ShotTimelinePlan>> {
    if (inputs.length === 0) {
        return new Map();
    }

    // Use the model from the first input or default
    const modelName = inputs[0].model || getEffectiveModel("shot_timeline_analysis", "text");

    const prompt = buildBatchShotTimelinePrompt(inputs);

    // Dry run check
    if (inputs.some(i => i.dryRun)) {
        const mockMap = new Map<number, ShotTimelinePlan>();
        inputs.forEach((input, index) => {
            mockMap.set(index, {
                prompt,
                model: modelName,
                config: { temperature: 0.85 },
                inputs: input,
                phaseCount: 0,
                phases: []
            } as unknown as ShotTimelinePlan);
        });
        return mockMap;
    }

    // Increase token limit for batch response (default higher for batch)
    const maxOutputTokens = getModelMaxOutputTokens(modelName, 65536);

    try {
        const response = await unifiedAI.models.generateContent({
            model: modelName,
            contents: [{ parts: [{ text: prompt }] }],
            config: {
                temperature: 0.85,
                responseMimeType: "application/json",
                maxOutputTokens, // Higher limit for batch
                safetySettings: [
                    { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
                    { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
                    { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
                    { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
                    { category: "HARM_CATEGORY_CIVIC_INTEGRITY", threshold: "BLOCK_NONE" }
                ],
            }
        });

        const text = response.text || "";

        if (!text.trim()) {
            throw new Error(`AI returned empty response text. FinishReason: ${response.candidates?.[0]?.finishReason}`);
        }

        // Parse batch response
        // Expected format: { "timelines": { "0": { ...plan... }, "1": { ...plan... } } }
        let parsedRoot: { timelines: Record<string, ShotTimelinePlan> };
        try {
            parsedRoot = parseAIResponse(text, { timelines: {} });
        } catch (e) {
            console.error("[ShotTimelineBatch] Failed to parse batch JSON:", text.substring(0, 500));
            throw e;
        }

        const resultMap = new Map<number, ShotTimelinePlan>();
        const timelines = parsedRoot.timelines || {};

        inputs.forEach((input, index) => {
            const plan = timelines[String(index)];

            // Validation and Fallback (Logic similar to single generation)
            if (!plan || !plan.phases || plan.phases.length === 0) {
                console.warn(`[ShotTimelineBatch] Missing or invalid plan for index ${index}`);
                return; // Skip invalid plans, caller handles missing keys
            }

            resultMap.set(index, validateAndNormalizePlan(plan, input.duration));
        });

        return resultMap;

    } catch (error) {
        console.error("[ShotTimelineBatch] Batch generation failed:", error);
        throw error;
    }
}



// Helpers

function getModelMaxOutputTokens(modelName: string, defaultValue: number): number {
    try {
        const modelsConfig = getModelsConfig();
        const canonicalModelName = modelName.replace(/^models\//, "");
        const modelConfig = modelsConfig.text_models?.[canonicalModelName];
        if (modelConfig?.max_output_tokens) {
            return modelConfig.max_output_tokens;
        }
    } catch (error) {
        console.warn("[ShotTimeline] Failed to get model config, using default maxOutputTokens:", error);
    }
    return defaultValue;
}

function validateAndNormalizePlan(plan: ShotTimelinePlan, duration: number): ShotTimelinePlan {
    if (plan.phases.length > 9) {
        console.warn(`[ShotTimeline] Phase count ${plan.phases.length} exceeds maximum 9, truncating`);
        plan.phases = plan.phases.slice(0, 9);
        plan.phaseCount = plan.phases.length;
    }

    // Ensure phases are sorted by startTime
    plan.phases.sort((a, b) => a.startTime - b.startTime);

    // Normalize phases
    const totalPhases = plan.phases.length;
    plan.phases = plan.phases.map((phase, index) => normalizePhase(phase, index, duration, totalPhases));

    return plan;
}
