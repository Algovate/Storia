import { buildBaseNegativePrompt, buildItemStyleReferenceInstructions } from "./common";

/**
 * Build item generation prompt
 */
export function buildItemPrompt(
    name: string,
    description: string,
    category: string,
    style: { positive: string; negative: string } | null,
    hasReferences: boolean,
    referenceCount: number,
    isReferenceSheet: boolean = false
): string {
    const basePrompt = isReferenceSheet
        ?`Create a professional item reference sheet for a 3D artist.
Item Name: ${name}
Category: ${category}
Description: ${description}`
        : `Create a high-quality concept art asset of an item/prop.
Item Name: ${name}
Category: ${category}
Description: ${description}`;

    let prompt = basePrompt;

    if (hasReferences) {
        prompt += buildItemStyleReferenceInstructions(true, referenceCount, "item");
    }

    if (isReferenceSheet) {
        prompt += `

Requirements:
- Three distinct views: Isometric perspective, Front view, and Side/Top view.
- Neutral, plain background (grey or white) for easy asset extraction.
- Consistent proportions and details across all views.
- High-quality concept art style.`;
    }

    prompt += `

Style: ${style ? style.positive : ""}
Avoid: ${style ? style.negative : ""}

NEGATIVE PROMPT / RESTRICTIONS:
${hasReferences ? "- DO NOT include any text, names, or labels from the reference image(s).\\n- DO NOT make the item look like the reference item(s).\\n" : ""}- ${buildBaseNegativePrompt()}`;

    if (!isReferenceSheet) {
        prompt += `
- Focus on the item with a neutral background suitable for asset extraction.`;
    }

    return prompt;
}
