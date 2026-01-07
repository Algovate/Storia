/**
 * Panel Analyzer - Analyzes panels for video and audio parameters
 */

import { analyzeImageForVideoAndAudioParams } from "@/lib/ai/visualParameterAnalysis";
import { analyzeDialogueForVoiceParams } from "@/lib/voice/dialogueAnalysis";
import type { Character } from "@/types/episode";
import type { PanelAnalysisInput, PanelAnalysisResult } from "./types";
import { getAnalysisConfig } from "@/lib/config/server";
import { enrichPanel } from "@/lib/ai/panelEnricher";
import { getContinuationChainContext } from "@/lib/panels/chainUtils";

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
    episodeId: string
): Promise<PanelAnalysisResult> {
    const analysisConfig = getAnalysisConfig().ai_analysis;
    let visualVideoResult = null;
    let visualAudioResult = null;
    let visualEnrichment = null;

    // Combined visual analysis (single model call)
    if (panel.imageData && (scope === "all" || scope === "video" || scope === "audio")) {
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
            console.error(`Visual analysis failed for panel ${panel.id}:`, err);
            return null;
        });
        if (combined) {
            visualVideoResult = combined.video;
            visualAudioResult = combined.audio;
        }
    }

    // Text-based enrichment for panels (adds shot/camera/staging/audio hints)
    const enrichCfg = analysisConfig.enrich_panel;
    const shouldEnrich = Boolean(
        enrichCfg?.enabled &&
        (panel.action?.trim().length || 0) >= Math.max(1, enrichCfg.min_action_len || 0)
    );
    if (shouldEnrich) {
        visualEnrichment = await enrichPanel({
            action: panel.action,
            emotion: panel.emotion,
            dialogue: panel.dialogue,
            sceneMood: panel.sceneMood,
            sceneSetting: panel.sceneSetting,
            cameraType: panel.cameraType,
            cameraAngle: panel.cameraAngle,
            rhythmTag: panel.rhythmTag,
            chainContext: panel.chainContext,
        }).catch(err => {
            console.error(`Panel enrichment failed for panel ${panel.id}:`, err);
            return null;
        });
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
        visualEnrichment,
    };
}

/**
 * Analyze a batch of panels in parallel
 */
export async function analyzePanelBatch(
    panels: PanelAnalysisInput[],
    scope: "audio" | "video" | "all",
    episodeId: string
): Promise<PanelAnalysisResult[]> {
    const analysisConfig = getAnalysisConfig().ai_analysis;
    const concurrency = Math.max(1, Math.floor(analysisConfig.concurrency || 4));

    // Pre-calculate chain contexts for the batch
    // We need the full list of panels to determine chain context accurately
    // Note: panels array here is the batch. If chains span across batches, this might be incomplete.
    // However, typically analyzePanelBatch is called with all panels or we assume local context is sufficient for now.
    // Ideally `panels` here should be related panels.
    const chainContexts = panels.map(p => {
        // Construct a partial object compatible with getContinuationChainContext
        // We need id, previousPanelId, chainType, action, duration estimate, imageUrl, and endImageUrl
        // imageUrl and endImageUrl are required for isContinuationChain to validate chain relationships
        return getContinuationChainContext({
            id: p.id,
            previousPanelId: p.previousPanelId,
            chainType: p.chainType,
            action: p.action,
            targetVideoDuration: p.currentConfig?.duration || 5, // fallback
            order: p.order,
            imageUrl: p.imageUrl || null,
            endImageUrl: p.endImageUrl || null,
        } as any, panels.map(pp => ({
            id: pp.id,
            previousPanelId: pp.previousPanelId,
            chainType: pp.chainType,
            action: pp.action,
            targetVideoDuration: pp.currentConfig?.duration || 5,
            order: pp.order,
            imageUrl: pp.imageUrl || null,
            endImageUrl: pp.endImageUrl || null,
        }) as any));
    });

    const panelsWithContext = panels.map((p, i) => ({
        ...p,
        chainContext: chainContexts[i]
    }));

    return mapWithConcurrency(panelsWithContext, concurrency, (panel) => analyzePanel(panel, scope, episodeId));
}
