/**
 * Panel Analyzer - Analyzes panels for video and audio parameters
 */

import { analyzeImageForVideoAndAudioParams, type VisualVideoParams, type VisualAudioParams } from "@/lib/ai/visualParameterAnalysis";
import { analyzeDialogueForVoiceParams } from "@/lib/voice/dialogueAnalysis";
import type { Character, VoiceConfig } from "@/types/episode";
import type { PanelAnalysisInput, PanelAnalysisResult } from "./types";
import { getAnalysisConfig } from "@/lib/config/server";
import { enrichPanel, type PanelEnrichment } from "@/lib/ai/panelEnricher";
import { LogTimer } from "@/lib/infra/performance-logger";
import { logger } from "@/lib/infra/logger";

// =============================================================================
// Helper Functions
// =============================================================================

function hasCompleteVoiceConfig(rawVoiceConfig: string | null | undefined): boolean {
    if (!rawVoiceConfig) return false;
    try {
        const parsed = typeof rawVoiceConfig === "string" ? JSON.parse(rawVoiceConfig) : rawVoiceConfig;
        return !!(parsed?.timbre && parsed?.speed && parsed?.emotionVariation !== undefined);
    } catch {
        return false;
    }
}

function parseVoiceConfig(voiceConfig: string | null | undefined): VoiceConfig | null {
    if (!voiceConfig) return null;
    try {
        return typeof voiceConfig === "string" ? JSON.parse(voiceConfig) : voiceConfig;
    } catch {
        return null;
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

// =============================================================================
// Analysis Functions
// =============================================================================

/**
 * Perform visual analysis on panel image
 */
async function performVisualAnalysis(
    panel: PanelAnalysisInput,
    enabled: boolean
): Promise<{ video: VisualVideoParams | null; audio: VisualAudioParams | null }> {
    if (!enabled || !panel.imageData) {
        return { video: null, audio: null };
    }

    const timer = LogTimer.start(`VisualAnalysis-${panel.id}`);
    try {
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
        );
        return {
            video: combined?.video || null,
            audio: combined?.audio || null,
        };
    } catch (err) {
        logger.error(`Visual analysis failed for panel ${panel.id}:`, err);
        return { video: null, audio: null };
    } finally {
        timer.end();
    }
}

/**
 * Perform panel enrichment analysis
 */
async function performPanelEnrichment(
    panel: PanelAnalysisInput,
    enabled: boolean,
    minActionLen: number
): Promise<PanelEnrichment | null> {
    const actionLength = panel.action?.trim().length || 0;
    if (!enabled || actionLength < minActionLen) {
        return null;
    }

    const timer = LogTimer.start(`EnrichPanel-${panel.id}`);
    try {
        return await enrichPanel({
            action: panel.action,
            emotion: panel.emotion,
            dialogue: panel.dialogue,
            sceneMood: panel.sceneMood,
            sceneSetting: panel.sceneSetting,
            cameraType: panel.cameraType,
            cameraAngle: panel.cameraAngle,
            rhythmTag: panel.rhythmTag,
        });
    } catch (err) {
        logger.error(`Panel enrichment failed for panel ${panel.id}:`, err);
        return null;
    } finally {
        timer.end();
    }
}

/**
 * Perform dialogue analysis for voice parameters
 */
async function performDialogueAnalysis(
    panel: PanelAnalysisInput,
    scope: "audio" | "video" | "all",
    episodeId: string,
    skipDialogue: boolean,
    minDialogueLen: number
): Promise<(Partial<VoiceConfig> & { confidence: number; reasoning: string }) | null> {
    if (
        skipDialogue ||
        scope === "video" ||
        !panel.dialogue ||
        !panel.characters ||
        panel.characters.length === 0
    ) {
        return null;
    }

    const dialogueLength = panel.dialogue.trim().length;
    if (dialogueLength < minDialogueLen) {
        return null;
    }

    const charForAnalysis = panel.characters[0];
    if (hasCompleteVoiceConfig(charForAnalysis.voiceConfig)) {
        return null;
    }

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
        voiceConfig: parseVoiceConfig(charForAnalysis.voiceConfig),
    };

    const timer = LogTimer.start(`DialogueAnalysis-${panel.id}`);
    try {
        return await analyzeDialogueForVoiceParams(
            panel.dialogue,
            character,
            panel.emotion
        );
    } catch (err) {
        logger.error(`Dialogue analysis failed for panel ${panel.id}:`, err);
        return null;
    } finally {
        timer.end();
    }
}

// =============================================================================
// Main Functions
// =============================================================================

/**
 * Analyze a single panel for video and audio parameters
 */
export async function analyzePanel(
    panel: PanelAnalysisInput,
    scope: "audio" | "video" | "all",
    episodeId: string,
    enableEnrichment: boolean = true
): Promise<PanelAnalysisResult> {
    const config = getAnalysisConfig().ai_analysis;

    // Perform visual analysis if enabled
    const { video: visualVideoResult, audio: visualAudioResult } = await performVisualAnalysis(
        panel,
        config.enable_visual_analysis
    );

    // Perform panel enrichment if enabled
    const visualEnrichment = enableEnrichment
        ? await performPanelEnrichment(
              panel,
              config.enrich_panel.enabled,
              config.enrich_panel.min_action_len
          )
        : null;

    // Perform dialogue analysis if needed
    const dialogueAnalysisResult = await performDialogueAnalysis(
        panel,
        scope,
        episodeId,
        config.skip_dialogue,
        config.min_dialogue_len
    );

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
