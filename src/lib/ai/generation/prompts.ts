
import { getStrictNegativePrompt, getStrictNoTextInstruction, getStyleReferenceExclusionPrompt } from "../prompts"; // Are these already there? Yes, "../prompts" relative to this new file is "src/lib/ai/prompts.ts" which exists. Wait, if I'm in src/lib/ai/generation, then "../prompts" is src/lib/ai/prompts.ts. Correct.
import type { StyleContext } from "@/lib/style/composer";
import type { CharacterConstraints, CharacterReferenceInput, PromptConstraints, SceneContext } from "./types";
import { getCinematicStylePrompt } from "@/types/style";
import { getAIConfig } from "@/lib/config/server";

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

    return parts.length > 0 ? `\n${parts.join("\n")}` : "";
}

/**
 * Build style context section for prompts
 */
export function buildStyleContextPrompt(styleContext?: StyleContext | null): string {
    if (!styleContext) return "";

    const parts: string[] = [];
    if (styleContext.toneGuideline) parts.push(`Tone: ${styleContext.toneGuideline}`);
    if (styleContext.lightingStyle) parts.push(`Lighting: ${styleContext.lightingStyle}`);

    if (styleContext.colorPalette) {
        const colorDesc = styleContext.colorPalette.name
            ? `${styleContext.colorPalette.name} color palette (${styleContext.colorPalette.hex?.join(", ") || ""})`
            : styleContext.colorPalette.hex?.length
                ? `Color palette: ${styleContext.colorPalette.hex.join(", ")}`
                : null;
        if (colorDesc) parts.push(`Color Grade: ${colorDesc}`);
    }

    if (styleContext.textureStyle) parts.push(`Texture/Film: ${styleContext.textureStyle}`);

    if (styleContext.cinematicStyle) {
        const cinematicPrompt = getCinematicStylePrompt(styleContext.cinematicStyle);
        if (cinematicPrompt) parts.push(`Camera Language: ${cinematicPrompt}`);
    }

    return parts.length > 0 ? `\n\n${parts.join("\n")}` : "";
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

    return hints.length > 0 ? `\n\n${hints.join("\n")}` : "";
}

/**
 * Build item contexts section for prompts
 */
export function buildItemContextsPrompt(itemContexts?: Array<{ name: string; description: string }> | null): string {
    if (!itemContexts || itemContexts.length === 0) return "";

    let prompt = `\n\n[ITEM/PROP EMPHASIS]:`;
    itemContexts.forEach((item) => {
        prompt += `\n- Prop Name: ${item.name}`;
        prompt += `\n  Description: ${item.description}`;
        prompt += `\n  Requirement: This item MUST appear in the panel and match the description.`;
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

    return negativeConstraints.length > 0 ? `\nAVOID: ${negativeConstraints.join(", ")}` : "";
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

    if (description) prompt += `\nDescription: ${description}`;
    if (setting) prompt += `\nLocation type/Setting: ${setting}`;
    if (mood) prompt += `\nMood/Atmosphere: ${mood}`;

    if (hasReferences) {
        prompt += buildItemStyleReferenceInstructions(true, referenceCount, "location");
        prompt += `\nExtract and apply: line weight, coloring technique, shading method, texture style, lighting approach.`;
    }

    if (style) {
        prompt += `\n\nStyle: ${style.positive}.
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
${hasReferences ? "- DO NOT copy location layout, architecture, or environment content from reference image(s)\n- DO NOT include any text, names, labels, or specific objects from reference image(s)\n- DO NOT replicate the reference location - only use its artistic style\n" : ""}- ${buildBaseNegativePrompt()}
- NO signs, NO labels`;

    return prompt;
}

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

    if (setting) prompt += `\nLocation: ${setting}`;
    if (mood) prompt += `\nMood/Atmosphere: ${mood}`;

    if (hasReferences) {
        prompt += buildItemStyleReferenceInstructions(true, referenceCount, "scene");
        prompt += `\nExtract and apply: line weight, coloring technique, shading method, texture style, lighting approach.`;
    }

    if (style) {
        prompt += `\n\nStyle: ${style.positive}.
Avoid: ${style.negative}.`;
    }

    prompt += `
  
Requirements:
- NO characters or people in the image
- Focus on environment, architecture, and atmosphere
- Establish the visual tone and lighting for this scene
- Professional quality background art suitable for story panels

NEGATIVE PROMPT / RESTRICTIONS:
${hasReferences ? "- DO NOT copy scene content, composition, or layout from reference image(s)\n- DO NOT include any text, names, labels, or specific objects from reference image(s)\n- DO NOT replicate the reference scene - only use its artistic style\n" : ""}- ${buildBaseNegativePrompt()}
- NO signs, NO labels`;

    return prompt;
}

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
        ? `Create a professional item reference sheet for a 3D artist.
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
${hasReferences ? "- DO NOT include any text, names, or labels from the reference image(s).\n- DO NOT make the item look like the reference item(s).\n" : ""}- ${buildBaseNegativePrompt()}`;

    if (!isReferenceSheet) {
        prompt += `
- Focus on the item with a neutral background suitable for asset extraction.`;
    }

    return prompt;
}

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
    outputInstruction?: string
): string {
    let prompt = `Create a character reference sheet.
Name: ${name}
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

${outputInstruction || "Create a professional character design sheet including three views: Front view, Side view, and Back view. Full body character reference."}`;

    return prompt;
}

/**
 * Detect lighting conditions from scene description text
 * Returns null if no clear lighting indication, or the inferred timeOfDay value
 */
export function detectLightingFromScene(action: string, sceneContext?: SceneContext | null): string | null {
    const combinedText = [
        action,
        sceneContext?.description,
        sceneContext?.mood
    ].filter(Boolean).join(' ').toLowerCase();

    // Keywords for dark/low light conditions
    const darkKeywords = ['昏暗', '黑暗', '昏暗的', '黑暗的', '阴暗', '阴暗的', '夜晚', '夜间', '深夜', '灯火', '烛光', '炉火', '暗处', '阴影', '幽暗', '漆黑'];
    const darkMatches = darkKeywords.filter(kw => combinedText.includes(kw.toLowerCase()));

    // Keywords for bright/noon conditions
    const brightKeywords = ['明亮', '阳光', '正午', '中午', '白天', '日照', '光明', '亮堂', '亮光'];
    const brightMatches = brightKeywords.filter(kw => combinedText.includes(kw.toLowerCase()));

    // Keywords for golden hour
    const goldenKeywords = ['黄昏', '夕阳', '日落', '日出', '晨曦', '暮色', '金色', '暖光'];
    const goldenMatches = goldenKeywords.filter(kw => combinedText.includes(kw.toLowerCase()));

    // Keywords for night
    const nightKeywords = ['夜晚', '夜间', '深夜', '午夜', '天黑'];
    const nightMatches = nightKeywords.filter(kw => combinedText.includes(kw.toLowerCase()));

    // Priority: explicit dark/night > golden > bright > null
    if (darkMatches.length > 0 || nightMatches.length > 0) {
        return 'night'; // Use night for dark scenes
    }
    if (goldenMatches.length > 0) {
        return 'golden_hour';
    }
    if (brightMatches.length > 0) {
        return 'noon';
    }

    return null;
}

/**
 * Adjust panelCinematicPrompt based on scene description to avoid conflicts
 */
export async function adjustCinematicPromptForScene(
    panelCinematicPrompt: string | null,
    action: string,
    sceneContext?: SceneContext | null
): Promise<string | null> {
    if (!panelCinematicPrompt) return null;

    // Detect lighting from scene
    const detectedLighting = detectLightingFromScene(action, sceneContext);
    if (!detectedLighting) return panelCinematicPrompt; // No conflict detected

    // Check if panelCinematicPrompt contains time of day information
    const timeOfDayPatterns = [
        /midday harsh sunlight/i,
        /golden hour/i,
        /blue hour/i,
        /night time/i,
        /overcast/i
    ];

    const hasTimeOfDay = timeOfDayPatterns.some(pattern => pattern.test(panelCinematicPrompt || ''));

    if (hasTimeOfDay) {
        // Extract focal length and depth of field from existing prompt
        const parts = panelCinematicPrompt.split(',').map(p => p.trim());
        const focalLengthPart = parts.find(p => /mm|focal|lens/.test(p));
        const dofPart = parts.find(p => /depth of field|f\/|dof|bokeh/i.test(p));

        // Rebuild with detected lighting
        const { getTimeOfDayPrompt } = await import('@/types/cinematic');
        const newTimeOfDayPrompt = getTimeOfDayPrompt(detectedLighting as 'golden_hour' | 'blue_hour' | 'noon' | 'night' | 'overcast');

        const newParts: string[] = [];
        if (newTimeOfDayPrompt) newParts.push(newTimeOfDayPrompt);
        if (focalLengthPart) newParts.push(focalLengthPart);
        if (dofPart) newParts.push(dofPart);

        return newParts.length > 0 ? newParts.join(', ') : panelCinematicPrompt;
    }

    return panelCinematicPrompt;
}

export function calculateCameraPrompt(
    actionSemantic: { camera: string } | null | undefined,
    cameraType: string | null,
    cameraAngle: string | null
): string {
    const effectiveCamera = actionSemantic?.camera || cameraType;
    const cameraAngleDescriptions = getAIConfig().image_generation.camera_angles;

    let cameraPrompt = "";
    if (effectiveCamera) {
        cameraPrompt = `Camera: ${effectiveCamera}`;
    }
    if (cameraAngle && cameraAngle !== "eye-level") {
        const angleDesc = cameraAngleDescriptions[cameraAngle] || cameraAngle;
        cameraPrompt += cameraPrompt ? `, ${angleDesc}` : `Camera angle: ${angleDesc}`;
    }
    return cameraPrompt;
}

export function strengthenPrompt(basePrompt: string, characterDescription: string, attempt: number): string {
    if (attempt === 1) return basePrompt;

    if (attempt === 2) {
        return basePrompt + `\n\nCRITICAL CONSISTENCY REQUIREMENT:
The character MUST maintain exact appearance matching: ${characterDescription}`;
    }

    return basePrompt + `\n\nMAXIMUM CONSISTENCY REQUIRED - FINAL ATTEMPT:
Character specification: ${characterDescription}
The character must look IDENTICAL to the reference in every aspect.`;
}

// Exported for Dry Run usage
export async function buildPanelPrompt(
    action: string,
    emotion: string | null,
    cameraType: string | null,
    cameraAngle: string | null,
    dialogue: string | null,
    characterDescription: string,
    narration: string | null,
    charactersOnScreen: string[] | null,
    characterConstraints: CharacterConstraints | null,
    promptConstraints: PromptConstraints | null,
    actionSemantic: { category: string; intensity: string; camera: string } | null | undefined,
    style: { positive: string; negative: string } | null,
    retryAttempt: number | undefined,
    globalNegativePrompt: string | null,
    sceneReferenceImageData: string | undefined,
    sceneContext?: SceneContext | null,
    itemContexts?: Array<{
        name: string;
        description: string;
    }> | null,
    panelCinematicPrompt?: string | null,
    styleContext?: StyleContext | null
): Promise<{ prompt: string; images: Array<{ data: string; mimeType?: string; label?: string }> }> {
    let prompt = `Create a storyboard panel image:
Visual Content: ${action}
Character: ${characterDescription}`;

    // Add scene context
    prompt += buildSceneContextPrompt(sceneContext);

    // Add character constraints
    if (charactersOnScreen && charactersOnScreen.length > 0) {
        prompt += `\nCharacters on screen: ${charactersOnScreen.join(", ")}`;
    }

    if (characterConstraints?.includeOnly && characterConstraints.includeOnly.length > 0) {
        prompt += `\nInclude ONLY these characters: ${characterConstraints.includeOnly.join(", ")}`;
    }

    if (promptConstraints?.positive && promptConstraints.positive.length > 0) {
        prompt += `\nMust include: ${promptConstraints.positive.join(", ")}`;
    }

    if (emotion) prompt += `\nEmotion: ${emotion}`;

    const cameraPrompt = calculateCameraPrompt(actionSemantic, cameraType, cameraAngle);
    if (cameraPrompt) prompt += `\n${cameraPrompt}`;

    // Add dialogue or narration
    if (narration) {
        prompt += `\nStory Context (VISUAL REFERENCE ONLY): ${narration}\n(Note: This is for atmosphere. DO NOT render text/caption.)`;
    } else if (dialogue) {
        prompt += `\nCharacter Acting Context: The character is saying lines implying "${dialogue}"\n(Instruction: Depict the appropriate facial expression and body language matching this line. DO NOT generate speech bubbles or text.)`;
    }

    // Add action semantic
    if (actionSemantic) {
        prompt += `\n\nAction Emphasis:
- Action category: ${actionSemantic.category}
- Intensity: ${actionSemantic.intensity}
- Dynamic composition: Emphasize movement and impact`;
    }

    // Add character context hints
    prompt += buildCharacterContextHints(characterDescription);

    // Add item contexts
    prompt += buildItemContextsPrompt(itemContexts);

    // Add style context
    prompt += buildStyleContextPrompt(styleContext);

    // Add style
    if (style) {
        prompt += `\n\nStyle: ${style.positive}.
Avoid: ${style.negative}.`;
    }

    // Adjust cinematic prompt based on scene description to avoid conflicts
    const adjustedCinematicPrompt = panelCinematicPrompt
        ? await adjustCinematicPromptForScene(panelCinematicPrompt, action, sceneContext)
        : null;

    if (adjustedCinematicPrompt) {
        prompt += `\nCinematic Shot: ${adjustedCinematicPrompt}`;
    }

    if (sceneReferenceImageData) {
        prompt += `\nIMPORTANT: Use the provided scene reference image for the background/environment. Adapt the angle/perspective as needed for the shot, but keep the architectural/environmental details consistent.`;
    }

    // Add negative prompt section
    prompt += `\n\nNEGATIVE PROMPT / RESTRICTIONS:
- ${buildBaseNegativePrompt()}`;

    // Add negative constraints
    prompt += buildNegativeConstraintsPrompt(globalNegativePrompt, style, promptConstraints, characterConstraints);

    // Strengthen prompt on retry
    if (retryAttempt && retryAttempt > 1) {
        prompt = strengthenPrompt(prompt, characterDescription, retryAttempt);
    }

    return { prompt, images: [] }; // Images are handled separately in the main function but prompt structure needs to be consistent
}
