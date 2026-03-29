import { getStrictNegativePrompt, getStrictNoTextInstruction, getStyleReferenceExclusionPrompt } from "../../prompts";
import type { StyleContext } from "@/lib/style/composer";
import { getCinematicStylePrompt } from "@/types/style";
import type { CharacterConstraints, PromptConstraints, SceneContext } from "../types";

export { getStrictNegativePrompt, getStrictNoTextInstruction, getStyleReferenceExclusionPrompt };

/**
 * Build base negative prompt with common restrictions
 */
export function buildBaseNegativePrompt(includeStyleExclusion = false): string {
    const parts = [getStrictNegativePrompt()];
    if (includeStyleExclusion) {
        parts.push(getStyleReferenceExclusionPrompt());
    }
    parts.push(getStrictNoTextInstruction());
    return parts.join("\n- ");
}

/**
 * Build style reference instructions for prompts
 */
export function buildStyleReferenceInstructions(
    hasReferences: boolean,
    referenceCount: number,
    strength: "light" | "medium" | "strong" = "light",
    featureExclusion = true
): string {
    if (!hasReferences) return "";

    const strengthInstructions = {
        light: "Use the reference image(s) ONLY as a subtle artistic style guide. Minimize visual influence.",
        medium: "Use the reference image(s) for artistic style reference. Maintain clear separation from reference character features.",
        strong: "Use the reference image(s) for artistic style reference, but strictly avoid copying any character features."
    };

    const strengthInstruction = strengthInstructions[strength] || strengthInstructions.light;
    const featureExclusionText = featureExclusion
        ? `
CRITICAL - FEATURE EXCLUSION:
- DO NOT copy ANY physical features from the reference image(s): horns, antlers, wings, tails, special hairstyles, facial features, body proportions, accessories, clothing details, or any visual elements.
- DO NOT copy the character's appearance, gender, age, species, or any identifying characteristics.
- DO NOT reuse face shape, eyes, nose, mouth, hairstyle silhouette, clothing silhouette, age impression, gender presentation, or body build from the reference image(s).
- ONLY reference artistic techniques: line weight, coloring method, shading style, rendering approach.
- The character MUST be created entirely from the "Appearance" description above, using ONLY the artistic style from the reference image(s).`
        : "";

    return `
IMPORTANT - STYLE REFERENCE USAGE:
The provided reference image(s) ${referenceCount > 1 ? "are" : "is"} for ART STYLE ONLY (line weight, coloring method, shading style, rendering technique).
${strengthInstruction}
${featureExclusionText}

YOU MUST DRAW A COMPLETELY NEW CHARACTER matching the "Appearance" description above, but rendered in the artistic "Style" of the reference image(s).`;
}

/**
 * Build style reference instructions for non-character items (locations, scenes, items)
 */
export function buildItemStyleReferenceInstructions(
    hasReferences: boolean,
    referenceCount: number,
    itemType: "location" | "scene" | "item"
): string {
    if (!hasReferences) return "";

    const itemTypeMap = {
        location: {
            singular: "location",
            plural: "locations",
            exclusion: "location layout, specific architecture, or environment content"
        },
        scene: {
            singular: "scene",
            plural: "scenes",
            exclusion: "scene composition, environment layout, specific objects, or scene content"
        },
        item: {
            singular: "item",
            plural: "items",
            exclusion: "the item from the reference image(s)"
        }
    };

    const typeInfo = itemTypeMap[itemType];
    const itemText = referenceCount > 1 ? typeInfo.plural : typeInfo.singular;

    return `
IMPORTANT - STYLE REFERENCE USAGE:
The provided reference image(s) ${referenceCount > 1 ? "are" : "is"} for ART STYLE ONLY (line weight, coloring method, shading style).
DO NOT COPY ${itemType === "item" ? typeInfo.exclusion : `the ${itemText} from the reference image(s)`}.
YOU MUST DRAW A NEW ${itemType.toUpperCase()} matching the "Description" above, but rendered in the "Style" of the reference image(s).`;
}

/**
 * Build scene context section for prompts
 */
export function buildSceneContextPrompt(sceneContext?: SceneContext | null): string {
    if (!sceneContext) return "";

    const parts: string[] = [];
    if (sceneContext.description) parts.push(`Setting: ${sceneContext.description}`);
    if (sceneContext.location) parts.push(`Location: ${sceneContext.location}`);
    if (sceneContext.mood) parts.push(`Atmosphere: ${sceneContext.mood}`);

    return parts.length > 0 ? `\\n${parts.join("\\n")}` : "";
}

/**
 * Build style context section for prompts
 */
export function buildStyleContextPrompt(styleContext?: StyleContext | null): string {
    if (!styleContext) return "";

    const parts: string[] = [];
    if (styleContext.toneGuideline) parts.push(`Tone: ${styleContext.toneGuideline} `);
    if (styleContext.lightingStyle) parts.push(`Lighting: ${styleContext.lightingStyle} `);

    if (styleContext.colorPalette) {
        const colorDesc = styleContext.colorPalette.name
            ? `${styleContext.colorPalette.name} color palette(${styleContext.colorPalette.hex?.join(", ") || ""})`
            : styleContext.colorPalette.hex?.length
                ? `Color palette: ${styleContext.colorPalette.hex.join(", ")} `
                : null;
        if (colorDesc) parts.push(`Color Grade: ${colorDesc} `);
    }

    if (styleContext.textureStyle) parts.push(`Texture / Film: ${styleContext.textureStyle} `);

    if (styleContext.cinematicStyle) {
        const cinematicPrompt = getCinematicStylePrompt(styleContext.cinematicStyle);
        if (cinematicPrompt) parts.push(`Camera Language: ${cinematicPrompt} `);
    }

    return parts.length > 0 ? `\\n\\n${parts.join("\\n")}` : "";
}

/**
 * Build character context hints based on character description
 */
export function buildCharacterContextHints(characterDescription: string): string {
    const hints: string[] = [];

    if (characterDescription.includes('Profession:')) {
        hints.push("Character Context: Consider the character's profession when depicting their appearance, posture, and any relevant props or accessories.");
    }
    if (characterDescription.includes('Story role:')) {
        hints.push("Narrative Context: The character's story role should influence their visual presence and expression in the scene.");
    }
    if (characterDescription.includes('Personality:')) {
        hints.push("Personality Expression: Reflect the character's personality in their facial expression, body language, and overall demeanor.");
    }

    return hints.length > 0 ? `\\n\\n${hints.join("\\n")}` : "";
}

/**
 * Build item contexts section for prompts
 */
export function buildItemContextsPrompt(itemContexts?: Array<{ name: string; description: string }> | null): string {
    if (!itemContexts || itemContexts.length === 0) return "";

    let prompt = `\\n\\n[ITEM/PROP EMPHASIS]:`;
    itemContexts.forEach((item) => {
        prompt += `\\n- Prop Name: ${item.name}`;
        prompt += `\\n  Description: ${item.description}`;
        prompt += `\\n  Requirement: This item MUST appear in the panel and match the description.`;
    });

    return prompt;
}

/**
 * Build negative constraints section for prompts
 */
export function buildNegativeConstraintsPrompt(
    globalNegativePrompt: string | null,
    style?: { positive: string; negative: string } | null,
    promptConstraints?: PromptConstraints | null,
    characterConstraints?: CharacterConstraints | null
): string {
    const negativeConstraints = [
        globalNegativePrompt,
        style?.negative,
        ...(promptConstraints?.negative || []),
        ...(characterConstraints?.exclude || []),
    ].filter(Boolean);

    return negativeConstraints.length > 0 ? `\\nAVOID: ${negativeConstraints.join(", ")}` : "";
}

/**
 * Build dry run inputs object with reference images
 */
export function buildDryRunInputs(
    aspectRatio: string,
    referenceImages?: Array<{ data: string; mimeType?: string; label?: string }> | null,
    additionalInputs?: Record<string, string | number>
): Record<string, string | number> {
    const inputs: Record<string, string | number> = {
        aspectRatio,
        ...additionalInputs
    };

    if (referenceImages && referenceImages.length > 0) {
        referenceImages.forEach((refImg, idx) => {
            const key = refImg.label || `referenceImage_${idx}`;
            inputs[key] = refImg.data;
        });
    }

    return inputs;
}
