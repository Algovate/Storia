/**
 * Panel Analyzer - Analyzes panels for video and audio parameters
 */

import { analyzeImageForVideoAndAudioParams } from "@/lib/ai/visualParameterAnalysis";
import { analyzeDialogueForVoiceParams } from "@/lib/voice/dialogueAnalysis";
import type { Character } from "@/types/episode";
import type { PanelAnalysisInput, PanelAnalysisResult } from "./types";
import { getAnalysisConfig } from "@/lib/config/server";
import { enrichPanel } from "@/lib/ai/panelEnricher";
import { LogTimer } from "@/lib/performance-logger";
import { logger } from "@/lib/logger"; // Import logger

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
    episodeId: string,
    enableEnrichment: boolean = true
): Promise<PanelAnalysisResult> {
    const analysisConfig = getAnalysisConfig().ai_analysis;
    let visualVideoResult = null;
    let visualAudioResult = null;
    let visualEnrichment = null;

    // Combined visual analysis (single model call)
    // Only perform visual analysis if enabled in config
    const enableVisualAnalysis = analysisConfig.enable_visual_analysis ?? false;
    if (enableVisualAnalysis && panel.imageData && (scope === "all" || scope === "video" || scope === "audio")) {
        const timer = LogTimer.start(`VisualAnalysis-${panel.id}`);
        const combined = await analyzeImageForVideoAndAudioParams(
            panel.imageData,
            {
                action: panel.action,
                emotion: panel.emotion,
                dialogue: panel.dialogue,
                cameraType: panel.cameraType,
                sceneMood: panel.sceneMood,
                sceneSetting: panel.sceneSetting,
            },
            panel.imageMimeType || undefined
        ).catch(err => {
            logger.error(`Visual analysis failed for panel ${panel.id}:`, err);
            return null;
        });
        timer.end();
        if (combined) {
            visualVideoResult = combined.video;
            visualAudioResult = combined.audio;
        }
    }

    // Text-based enrichment for panels (adds shot/camera/staging/audio hints)
    const enrichCfg = analysisConfig.enrich_panel;
    const shouldEnrich = Boolean(
        enrichCfg?.enabled &&
        enableEnrichment &&
        (panel.action?.trim().length || 0) >= Math.max(1, enrichCfg.min_action_len || 0)
    );
    if (shouldEnrich) {
        const timer = LogTimer.start(`EnrichPanel-${panel.id}`);
        visualEnrichment = await enrichPanel({
            action: panel.action,
            emotion: panel.emotion,
            dialogue: panel.dialogue,
            sceneMood: panel.sceneMood,
            sceneSetting: panel.sceneSetting,
            cameraType: panel.cameraType,
            cameraAngle: panel.cameraAngle,
            rhythmTag: panel.rhythmTag,
        }).catch(err => {
            logger.error(`Panel enrichment failed for panel ${panel.id}:`, err);
            return null;
        });
        timer.end();
    }

    // Dialogue analysis for voice parameters
    let dialogueAnalysisResult = null;
    const skipDialogueEnv = analysisConfig.skip_dialogue;
    const minDialogueLength = Math.max(1, Math.floor(analysisConfig.min_dialogue_len || 4));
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
            episodeId: episodeId,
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
        const timer = LogTimer.start(`DialogueAnalysis-${panel.id}`);
        dialogueAnalysisResult = await analyzeDialogueForVoiceParams(
            panel.dialogue || "",
            character,
            panel.emotion
        ).catch(err => {
            logger.error(`Dialogue analysis failed for panel ${panel.id}:`, err);
            return null;
        });
        timer.end();
    }

    return {
        panel,
        visualVideoResult,
        visualAudioResult,
        dialogueAnalysisResult,
        visualEnrichment,
    };
}

/**
 * Analyze a batch of panels in parallel
 */
export async function analyzePanelBatch(
    panels: PanelAnalysisInput[],
    scope: "audio" | "video" | "all",
    episodeId: string,
    enableEnrichment: boolean = true
): Promise<PanelAnalysisResult[]> {
    const analysisConfig = getAnalysisConfig().ai_analysis;
    const concurrency = Math.max(1, Math.floor(analysisConfig.concurrency || 4));

    const timer = LogTimer.start(`BatchPanelAnalysis-${panels.length}panels`);
    const results = await mapWithConcurrency(panels, concurrency, (panel) => analyzePanel(panel, scope, episodeId, enableEnrichment));
    timer.end();
    return results;
}
