import { GoogleGenAI } from "@google/genai";
import { genAI, buildContentArray, MODEL_CONFIG } from "../geminiConfig";

/**
 * Sanitizes story content to be safe for general audiences while preserving the narrative.
 * Used as a fallback when the primary AI model blocks content due to safety filters.
 * 
 * @param text The original story text that triggered safety filters
 * @returns The sanitized version of the story
 */
export async function sanitizeContent(text: string): Promise<string> {
    console.log(`[sanitizeContent] Sanitizing text of length ${text.length}...`);

    const systemPrompt = `You are a professional editor. Your task is to rewrite the following story content to be safe for a general audience.
  
  RULES:
  1. Remove any explicit violence, hate speech, sexual content, or dangerous activities.
  2. Maintain the core narrative, plot points, and character motivations as much as possible.
  3. Replace graphic descriptions with implied or milder language.
  4. Return ONLY the sanitized text. Do not add any conversational filler or "Here is the sanitized version".
  
  CONTENT TO SANITIZE:
  ${text}`;

    try {
        const contents = buildContentArray(systemPrompt);

        // Use the flash model for speed and efficiency
        // We used a different model config if available, otherwise default text model
        const model = MODEL_CONFIG.storyParse || "models/gemini-3-flash-preview";

        const response = await genAI.models.generateContent({
            model,
            contents,
            config: {
                responseMimeType: "text/plain",
                safetySettings: [
                    // We need the sanitizer itself to NOT be blocked by the input
                    { category: "HARM_CATEGORY_HATE_SPEECH" as any, threshold: "BLOCK_NONE" as any },
                    { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT" as any, threshold: "BLOCK_NONE" as any },
                    { category: "HARM_CATEGORY_DANGEROUS_CONTENT" as any, threshold: "BLOCK_NONE" as any },
                    { category: "HARM_CATEGORY_HARASSMENT" as any, threshold: "BLOCK_NONE" as any },
                ],
            }
        });

        if (response.promptFeedback?.blockReason) {
            console.error("[sanitizeContent] Critical: Sanitizer input was blocked:", response.promptFeedback);
            throw new Error(`Sanitizer blocked: ${response.promptFeedback.blockReason}`);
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
