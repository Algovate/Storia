import { buildBaseNegativePrompt, buildStyleReferenceInstructions } from "./common";

/**
 * Build character reference prompt
 */
export function buildCharacterReferencePrompt(
    name: string,
    appearance: string,
    clothing: string,
    colors: string,
    style: { positive: string; negative: string } | null,
    hasReferences: boolean,
    referenceCount: number,
    strength: "light" | "medium" | "strong" = "light",
    featureExclusion: boolean = true,
    referenceType: "style" | "character" = "style",
    outputInstruction?: string,
    stateName?: string
): string {
    let prompt = `Create a character reference sheet.
Name: ${name}${stateName ? `\nCharacter State: ${stateName}` : ""}
Appearance: ${appearance}
Clothing: ${clothing}
Colors: ${colors}`;


    if (hasReferences) {
        if (referenceType === "character") {
            prompt += `
IMPORTANT - CHARACTER REFERENCE USAGE:
The provided reference image(s) represent the EXACT character to be drawn.
- You MUST maintain consistency with the reference character's physical features: hair, eyes, face, accessories, body type.
- Keep the same artistic style as the reference.
`;
        } else {
            prompt += buildStyleReferenceInstructions(
                true,
                referenceCount,
                strength,
                featureExclusion
            );
        }

        prompt += `

Style: ${style?.positive}.
Avoid: ${style?.negative}.

NEGATIVE PROMPT / RESTRICTIONS:
- ${buildBaseNegativePrompt(referenceType === "style")}
- DO NOT include any text, names, or labels from the reference image(s).
${referenceType === "style" ? "- DO NOT make the character look like the reference character(s)." : ""}
- NO watermarks, NO signature.`;
    } else {
        prompt += `

Style: ${style?.positive}.
Avoid: ${style?.negative}.

NEGATIVE PROMPT / RESTRICTIONS:
- ${buildBaseNegativePrompt()}`;
    }

    prompt += `

${outputInstruction || "Create a professional film production character turnaround board. STRICT LAYOUT REQUIREMENTS: 1. Center Area: Full body character lineup showing three views (Front view, Side view, Back view). 2. Left Margin Area: Include separate detailed panels showing 'Initial concept', 'Unique accessories', and 'Unique clothing details' with zoomed-in visual detail cutouts. 3. Right Margin Area: Include separate detailed panels showing 'Unique construction' and purely visual breakdowns (Strictly NO TEXT). Clean blueprint grid background. Organized character design sheet layout focusing solely on visual aesthetics. STRICT ANATOMY REQUIREMENTS: Ensure realistic human proportions (7 to 8 heads tall), avoid big heads or bobblehead proportions, natural head-to-body ratio."}`;

    return prompt;
}
