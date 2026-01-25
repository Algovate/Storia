import {
    buildContentArray,
} from "./config";
import { unifiedAI as genAI } from "./unifiedClient";
import { getEffectiveModel } from "@/lib/config/server";
import { DEFAULT_TEXT_SAFETY_SETTINGS } from "./safetySettings";
import { logger } from "@/lib/infra/logger";
import { getTemplate, buildPrompt } from "./story/templateUtils";
import { parseJsonFromText } from "./jsonUtils";

export interface MissingBeat {
    id: string; // Unique ID for key/rendering
    scriptSegment: string;
    contextPrior: string;
    contextAfter: string;
    suggestedAction: string;
    suggestedInsertAfterPanelId?: string; // Best guess for insertion point
    confidence: number;
}

export interface ScriptCoverageReport {
    missingBeats: MissingBeat[];
    completenessScore: number; // 0-1
}

/**
 * Analyzes the coverage of the original script by the current panels.
 * Identifies missing plot points or significant script segments that are not represented in the panels.
 */
export async function analyzeScriptCoverage(
    originalScript: string,
    panels: Array<{ id: string; order: number; action: string; dialogue?: string | null; narration?: string | null }>
): Promise<ScriptCoverageReport> {
    if (!originalScript || panels.length === 0) {
        return { missingBeats: [], completenessScore: 1.0 };
    }

    // 1. Prepare data for the prompt
    // Limit panels to reduce token usage if necessary, but ideally we send full context.
    // We format panels as a list of "Beat: [Action] (Dialogue: ...)"
    const panelsContext = panels
        .sort((a, b) => a.order - b.order)
        .map((p, i) => `Panel ${i + 1} (ID: ${p.id}): Action: "${p.action}" ${p.dialogue ? `, Dialogue: "${p.dialogue}"` : ""}`)
        .join("\n");

    // 2. Build Prompt
    // We need a template for "analyzeScriptCoverage". 
    // Since we might not be able to create a file in the prompt templates directory easily, 
    // I will use a direct prompt string here or assume a template exists/can be mocked.
    // For robustness, I'll use a direct prompt construction if getTemplate might fail or requires file creation.

    const systemPromptText = `
You are a professional storyboard script supervisor. Your job is to compare an ORIGINAL SCRIPT against the generated STORYBOARD PANELS to find missing plot beats.

**Original Script:**
${originalScript}

**Current Storyboard Panels:**
${panelsContext}

**Task:**
1. Identify key plot points, actions, or dialogue from the Script that are COMPLETELY MISSING from the Panels.
2. Ignore minor details or slight rewording. Focus on substantial narrative gaps.
3. For each missing beat, determine where it should be inserted (best matching Panel ID to insert AFTER).
4. Provide a suggested action description for the new panel (MUST BE IN CHINESE).

**Output JSON Format:**
{
  "missingBeats": [
    {
      "scriptSegment": "Original text substring that is missing",
      "contextPrior": "What happens before this beat in the script",
      "contextAfter": "What happens after this beat",
      "suggestedAction": "Visual action description for the missing beat (用中文描述画面)",
      "suggestedInsertAfterPanelIndex": number (0-based index of the panel to insert AFTER. Use -1 if it should be at the start),
      "confidence": number (0.0 to 1.0)
    }
  ],
  "completenessScore": number (0.0 to 1.0, estimated coverage)
}
  `;

    const contents = buildContentArray(systemPromptText);

    try {
        const response = await genAI.models.generateContent({
            model: getEffectiveModel("story_improvement", "text"), // Reuse a smart text model
            contents,
            config: {
                safetySettings: DEFAULT_TEXT_SAFETY_SETTINGS,
            },
        }, {
            caller: "[analyzeScriptCoverage]",
            businessDescription: "Analyzing script coverage",
        });

        const text = response.text || "";
        if (!text.trim()) {
            throw new Error("Empty response from AI");
        }

        const parsed = parseJsonFromText(text) as {
            missingBeats: Array<{
                scriptSegment: string;
                contextPrior: string;
                contextAfter: string;
                suggestedAction: string;
                suggestedInsertAfterPanelIndex: number;
                confidence: number;
            }>;
            completenessScore: number;
        };

        // 3. Map numeric indices back to Panel IDs
        const sortedPanels = panels.sort((a, b) => a.order - b.order);

        const missingBeats: MissingBeat[] = (parsed.missingBeats || []).map((beat, idx) => {
            let insertAfterId = undefined;

            if (beat.suggestedInsertAfterPanelIndex >= 0 && beat.suggestedInsertAfterPanelIndex < sortedPanels.length) {
                insertAfterId = sortedPanels[beat.suggestedInsertAfterPanelIndex].id;
            } else if (beat.suggestedInsertAfterPanelIndex >= sortedPanels.length) {
                insertAfterId = sortedPanels[sortedPanels.length - 1].id;
            }

            // Handle start of episode case (index -1) -> insertAfterId undefined puts it at start if logic handles it,
            // or we might need to specify it's "before" the first one. 
            // For now, let's assume UI handles "Insert After X". If we want to insert at absolute start, we might need a flag.
            // But typically we insert after the last matching beat.

            return {
                id: `missing_beat_${idx}_${Date.now()}`,
                scriptSegment: beat.scriptSegment,
                contextPrior: beat.contextPrior,
                contextAfter: beat.contextAfter,
                suggestedAction: beat.suggestedAction,
                suggestedInsertAfterPanelId: insertAfterId,
                confidence: beat.confidence
            };
        });

        return {
            missingBeats,
            completenessScore: parsed.completenessScore ?? 1.0
        };

    } catch (error) {
        logger.error("[analyzeScriptCoverage] Failed", error);
        return { missingBeats: [], completenessScore: 0.0 };
    }
}
