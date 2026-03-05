import { buildBaseNegativePrompt, buildItemStyleReferenceInstructions } from "./common";

/**
 * Build location generation prompt
 */
export function buildLocationPrompt(
    name: string,
    description: string | null | undefined,
    setting: string | null | undefined,
    mood: string | null | undefined,
    style: { positive: string; negative: string } | null,
    hasReferences: boolean,
    referenceCount: number
): string {
    let prompt = `Create a background/environment illustration for a location.
Location name: ${name}`;

    if (description) prompt += `\\nDescription: ${description}`;
    if (setting) prompt += `\\nLocation type/Setting: ${setting}`;
    if (mood) prompt += `\\nMood/Atmosphere: ${mood}`;

    if (hasReferences) {
        prompt += buildItemStyleReferenceInstructions(true, referenceCount, "location");
        prompt += `\\nExtract and apply: line weight, coloring technique, shading method, texture style, lighting approach.`;
    }

    if (style) {
        prompt += `\\n\\nStyle: ${style.positive}.
Avoid: ${style.negative}.`;
    }

    prompt += `
  
Requirements:
- NO characters or people in the image
- Focus on environment, architecture, and atmosphere
- Establish the visual tone and lighting for this location
- Professional quality background art suitable for story panels
- This location may be reused across multiple scenes, so create a versatile and consistent visual reference

NEGATIVE PROMPT / RESTRICTIONS:
${hasReferences ? "- DO NOT copy location layout, architecture, or environment content from reference image(s)\\n- DO NOT include any text, names, labels, or specific objects from reference image(s)\\n- DO NOT replicate the reference location - only use its artistic style\\n" : ""}- ${buildBaseNegativePrompt()}
- NO signs, NO labels`;

    return prompt;
}
