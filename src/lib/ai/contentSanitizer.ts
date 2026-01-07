import { HarmCategory, HarmBlockThreshold } from "@google/genai";
import { buildContentArray } from "../geminiConfig";
import { unifiedAI as genAI } from "./unifiedClient";
import { getEffectiveModel } from "../config/server";

/**
 * Sanitizes story content to be safe for general audiences while preserving the narrative.
 * Used as a fallback when the primary AI model blocks content due to safety filters.
 * 
 * @param text The original story text that triggered safety filters
 * @returns The sanitized version of the story
 */
const SANITIZER_SYSTEM_PROMPT = `You are a professional editor. Your task is to rewrite the following story content to be safe for a general audience.

RULES:
1. Remove any explicit violence, hate speech, sexual content, or dangerous activities.
2. Maintain the core narrative, plot points, and character motivations as much as possible.
3. Replace graphic descriptions with implied or milder language.
4. Return ONLY the sanitized text. Do not add any conversational filler or "Here is the sanitized version".`;

/**
 * Sanitizes story content to be safe for general audiences while preserving the narrative.
 * Used as a fallback when the primary AI model blocks content due to safety filters.
 * 
 * @param text The original story text that triggered safety filters
 * @returns The sanitized version of the story
 */
export async function sanitizeContent(text: string): Promise<string> {
    console.log(`[sanitizeContent] Sanitizing text of length ${text.length}...`);

    try {
        const parts = buildContentArray(SANITIZER_SYSTEM_PROMPT + "\n\nCONTENT TO SANITIZE:\n" + text);
        const contents = [{ parts }];

        // Use the configured sanitizer model (defaults to flash for speed)
        const model = getEffectiveModel("content_sanitizer", "text");

        const response = await genAI.models.generateContent({
            model,
            contents,
            config: {
                responseMimeType: "text/plain",
                safetySettings: [
                    // We need the sanitizer itself to NOT be blocked by the input
                    { category: HarmCategory.HARM_CATEGORY_HATE_SPEECH, threshold: HarmBlockThreshold.BLOCK_NONE },
                    { category: HarmCategory.HARM_CATEGORY_SEXUALLY_EXPLICIT, threshold: HarmBlockThreshold.BLOCK_NONE },
                    { category: HarmCategory.HARM_CATEGORY_DANGEROUS_CONTENT, threshold: HarmBlockThreshold.BLOCK_NONE },
                    { category: HarmCategory.HARM_CATEGORY_HARASSMENT, threshold: HarmBlockThreshold.BLOCK_NONE },
                ],
            }
        });

        if (response.promptFeedback?.blockReason) {
            const reason = response.promptFeedback.blockReason;
            console.error("[sanitizeContent] Critical: Sanitizer input was blocked:", reason);
            throw new Error(`Sanitizer blocked: ${reason}`);
        }

        const sanitizedText = response.text || "";

        if (!sanitizedText.trim()) {
            console.error("[sanitizeContent] Sanitizer returned empty response");
            throw new Error("Sanitizer returned empty response");
        }

        console.log(`[sanitizeContent] Successfully sanitized. New length: ${sanitizedText.length}`);
        return sanitizedText;

    } catch (error) {
        console.error("[sanitizeContent] Failed to sanitize content:", error);
        throw error;
    }
}
