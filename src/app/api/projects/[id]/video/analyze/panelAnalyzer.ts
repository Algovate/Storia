/**
 * Panel Analyzer - Analyzes panels for video and audio parameters
 */

import { analyzeImageForVideoAndAudioParams } from "@/lib/ai/visualParameterAnalysis";
import { analyzeDialogueForVoiceParams } from "@/lib/voiceParameterRecommendation";
import type { Character } from "@/types/project";
import type { PanelAnalysisInput, PanelAnalysisResult } from "./types";

function hasCompleteVoiceConfig(rawVoiceConfig: string | null | undefined): boolean {
    if (!rawVoiceConfig) return false;
    try {
        const parsed = typeof rawVoiceConfig === "string" ? JSON.parse(rawVoiceConfig) : rawVoiceConfig;
        return !!(parsed?.timbre && parsed?.speed && parsed?.emotionVariation !== undefined);
    } catch {
        return false;
    }
}

async function mapWithConcurrency<T, R>(
    items: T[],
    limit: number,
    mapper: (item: T, index: number) => Promise<R>
): Promise<R[]> {
    const results: R[] = new Array(items.length);
    let cursor = 0;

    const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
        while (true) {
            const current = cursor;
            if (current >= items.length) break;
            cursor += 1;
            results[current] = await mapper(items[current], current);
        }
    });

    await Promise.all(workers);
    return results;
}

/**
 * Analyze a single panel for video and audio parameters
 */
export async function analyzePanel(
    panel: PanelAnalysisInput,
    scope: "audio" | "video" | "all",
    projectId: string
): Promise<PanelAnalysisResult> {
    let visualVideoResult = null;
    let visualAudioResult = null;

    // Combined visual analysis (single model call)
    if (panel.imageData && (scope === "all" || scope === "video" || scope === "audio")) {
        const combined = await analyzeImageForVideoAndAudioParams(panel.imageData, {
            action: panel.action,
            emotion: panel.emotion,
            dialogue: panel.dialogue,
            cameraType: panel.cameraType,
            sceneMood: panel.sceneMood,
            sceneSetting: panel.sceneSetting,
        }).catch(err => {
            console.error(`Visual analysis failed for panel ${panel.id}:`, err);
            return null;
        });
        if (combined) {
            visualVideoResult = combined.video;
            visualAudioResult = combined.audio;
        }
    }

    // Dialogue analysis for voice parameters
    let dialogueAnalysisResult = null;
    const skipDialogueEnv = process.env.AI_ANALYSIS_SKIP_DIALOGUE === "1" || process.env.AI_ANALYSIS_SKIP_DIALOGUE === "true";
    const minDialogueLength = (() => {
        const val = Number(process.env.AI_ANALYSIS_MIN_DIALOGUE_LEN);
        return Number.isFinite(val) && val > 0 ? Math.floor(val) : 4;
    })();
    const shouldAnalyzeDialogue = Boolean(
        !skipDialogueEnv &&
        panel.dialogue &&
        panel.dialogue.trim().length >= minDialogueLength &&
        panel.characters &&
        panel.characters.length > 0 &&
        (scope === "all" || scope === "audio") &&
        !hasCompleteVoiceConfig(panel.characters[0]?.voiceConfig || null)
    );

    if (shouldAnalyzeDialogue && panel.characters && panel.characters.length > 0) {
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
            panel.dialogue || "",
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
    const envConcurrency = Number(process.env.AI_ANALYSIS_CONCURRENCY);
    const concurrency = Number.isFinite(envConcurrency) && envConcurrency > 0
        ? Math.floor(envConcurrency)
        : 4;
    return mapWithConcurrency(panels, concurrency, (panel) => analyzePanel(panel, scope, projectId));
}
