import { buildBaseNegativePrompt, buildItemStyleReferenceInstructions } from "./common";

/**
 * Build scene generation prompt
 */
export function buildScenePrompt(
    description: string,
    setting: string | null | undefined,
    mood: string | null | undefined,
    style: { positive: string; negative: string } | null,
    hasReferences: boolean,
    referenceCount: number,
    aspectRatio?: string
): string {
    let prompt = `Create a background/environment illustration for a scene.
Scene description: ${description}`;

    if (setting) prompt += `\\nLocation: ${setting}`;
    if (mood) prompt += `\\nMood/Atmosphere: ${mood}`;

    if (hasReferences) {
        prompt += buildItemStyleReferenceInstructions(true, referenceCount, "scene");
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
- Establish the visual tone and lighting for this scene
- Professional quality background art suitable for story panels

NEGATIVE PROMPT / RESTRICTIONS:
${hasReferences ? "- DO NOT copy scene content, composition, or layout from reference image(s)\\n- DO NOT include any text, names, labels, or specific objects from reference image(s)\\n- DO NOT replicate the reference scene - only use its artistic style\\n" : ""}- ${buildBaseNegativePrompt()}
- NO signs, NO labels`;

    return prompt;
}
