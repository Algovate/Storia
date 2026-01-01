/**
 * Panel Analyzer - Analyzes panels for video and audio parameters
 */

import { analyzeImageForVideoParams, analyzeImageForAudioParams } from "@/lib/ai/visualParameterAnalysis";
import { analyzeDialogueForVoiceParams } from "@/lib/voiceParameterRecommendation";
import type { Character } from "@/types/project";
import type { PanelAnalysisInput, PanelAnalysisResult } from "./types";

/**
 * Analyze a single panel for video and audio parameters
 */
export async function analyzePanel(
    panel: PanelAnalysisInput,
    scope: "audio" | "video" | "all",
    projectId: string
): Promise<PanelAnalysisResult> {
    // Visual video analysis
    const visualVideoResult = panel.imageData && (scope === "all" || scope === "video")
        ? await analyzeImageForVideoParams(panel.imageData, {
            action: panel.action,
            emotion: panel.emotion,
            dialogue: panel.dialogue,
            cameraType: panel.cameraType,
            sceneMood: panel.sceneMood,
            sceneSetting: panel.sceneSetting,
        }).catch(err => {
            console.error(`Visual video analysis failed for panel ${panel.id}:`, err);
            return null;
        })
        : null;

    // Visual audio analysis
    const visualAudioResult = panel.imageData && (scope === "all" || scope === "audio")
        ? await analyzeImageForAudioParams(panel.imageData, {
            action: panel.action,
            emotion: panel.emotion,
            dialogue: panel.dialogue,
            cameraType: panel.cameraType,
            sceneMood: panel.sceneMood,
            sceneSetting: panel.sceneSetting,
        }).catch(err => {
            console.error(`Visual audio analysis failed for panel ${panel.id}:`, err);
            return null;
        })
        : null;

    // Dialogue analysis for voice parameters
    let dialogueAnalysisResult = null;
    if (panel.dialogue && panel.characters && panel.characters.length > 0 && (scope === "all" || scope === "audio")) {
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
            panel.dialogue,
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
    const analysisPromises = panels.map(panel => analyzePanel(panel, scope, projectId));
    return Promise.all(analysisPromises);
}
