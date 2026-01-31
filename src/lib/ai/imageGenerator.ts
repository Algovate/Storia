import type {
    ImageGenerationResult,
} from "./config";
import { getEffectiveModel, getAIConfig } from "@/lib/config/server";
import { DEFAULT_IMAGE_MODEL } from "@/lib/config/constants";
import { composeStylePrompt, type StyleContext } from "@/lib/style/composer";
import { getCinematicStylePrompt } from "@/types/style";
import type { EndFrameEnrichment, KeyframeGenerationContext } from "@/types/keyframes";
import { unifiedAI } from "./unifiedClient";
import { sanitizeGenerationText, sanitizePromptConstraints } from "./generationSanitizer";
import type { EpisodeSanitizationConfig, SeriesSanitizationConfig } from "@/types/episode";
import { getStrictNegativePrompt, getStrictNoTextInstruction, getStyleReferenceExclusionPrompt } from "./prompts";

// ============================================================================
// Utility Functions
// ============================================================================

async function logImageAudit(
    episodeId: string | undefined,
    action: string,
    input: string,
    output: string | null,
    metadata?: Record<string, unknown>
) {
    if (!episodeId) return;
    try {
        // Extract durationMs and startTime from metadata
        const durationMs = metadata?.durationMs as number | undefined;
        if (!durationMs) {
            // Use director audit when duration tracking is not available
            const { logDirectorAudit } = await import("@/lib/audit/directorAudit");
            logDirectorAudit({
                episodeId,
                type: "image_director",
                action,
                input,
                output: output || undefined,
                metadata
            });
            return;
        }

        // Use audit helper with calculated start time
        const startTime = performance.now() - durationMs;
        const { imageAudit } = await import("@/lib/audit/auditHelper");
        // Remove durationMs from metadata for logging
        const restMetadata = { ...metadata };
        delete restMetadata.durationMs;
        imageAudit.log(action, episodeId, startTime, input, output, restMetadata);
    } catch (e) {
        console.warn("Failed to log image audit", e);
    }
}

/**
 * Helper to determine model override from input string
 */
function getTargetModel(imageGenModel?: string): string {
    return imageGenModel || DEFAULT_IMAGE_MODEL;
}

/**
 * Prepare style reference images array from string array
 */
function prepareStyleReferenceImages(
    styleReferenceImages?: string[],
    maxImages?: number
): Array<{ data: string; mimeType: string; label: string }> | undefined {
    if (!styleReferenceImages || styleReferenceImages.length === 0) {
        return undefined;
    }

    const effectiveImages = maxImages
        ? styleReferenceImages.slice(0, maxImages)
        : styleReferenceImages;

    return effectiveImages.map((img, idx) => ({
        data: img,
        mimeType: "image/png",
        label: `style_ref_${idx}`
    }));
}

/**
 * Sanitize multiple text inputs in parallel
 */
async function sanitizeTexts(
    texts: Array<{ value: string | null | undefined; key: string }>
): Promise<Record<string, string>> {
    const sanitized = await Promise.all(
        texts.map(({ value, key }) =>
            value ? sanitizeGenerationText(value).then(s => ({ key, value: s || value })) : Promise.resolve({ key, value: value || "" })
        )
    );

    return sanitized.reduce((acc, { key, value }) => {
        acc[key] = value;
        return acc;
    }, {} as Record<string, string>);
}

/**
 * Build base negative prompt with common restrictions
 */
function buildBaseNegativePrompt(includeStyleExclusion = false): string {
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
function buildStyleReferenceInstructions(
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
function buildItemStyleReferenceInstructions(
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
function buildSceneContextPrompt(sceneContext?: SceneContext | null): string {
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
function buildStyleContextPrompt(styleContext?: StyleContext | null): string {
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
function buildCharacterContextHints(characterDescription: string): string {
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
function buildItemContextsPrompt(itemContexts?: Array<{ name: string; description: string }> | null): string {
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
function buildNegativeConstraintsPrompt(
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
function buildDryRunInputs(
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
function buildLocationPrompt(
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
function buildScenePrompt(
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

    // Note: The caller might append --ar logic if needed, but usually that's passed to the API separately.
    // However, the original code for scene generation appended style and ar to prompt string in the returned object, 
    // but the actual prompt sent to API was the constructed one. 
    // Wait, in generateSceneImage (line 992 in original file), `finalPrompt` uses a different format if style exists. 
    // We should standardize this. For now, this builder constructs the prompt used for generation.

    return prompt;
}

/**
 * Build item generation prompt
 */
function buildItemPrompt(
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
function buildCharacterReferencePrompt(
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
 * Get sanitization configuration
 */
async function getSanitizationConfig(
    sanitizationConfig?: {
        episode?: EpisodeSanitizationConfig | null;
        series?: SeriesSanitizationConfig | null;
    }
): Promise<{
    episodeConfig?: EpisodeSanitizationConfig | null;
    seriesConfig?: SeriesSanitizationConfig | null;
    enableLazySanitize: boolean;
    sanitizeEnabled: boolean;
}> {
    const episodeConfig = sanitizationConfig?.episode;
    const seriesConfig = sanitizationConfig?.series;
    const { getEffectiveSanitizationConfig } = await import("./contentSanitizer");
    const effectiveSanitizeConfig = getEffectiveSanitizationConfig(episodeConfig, seriesConfig);
    const { enableLazySanitize, enabled: sanitizeEnabled } = effectiveSanitizeConfig;

    return {
        episodeConfig,
        seriesConfig,
        enableLazySanitize,
        sanitizeEnabled
    };
}

/**
 * Pre-sanitize panel inputs if lazy sanitize is disabled
 */
async function preSanitizePanelInputs(
    action: string,
    characterDescription: string,
    dialogue: string | null | undefined,
    narration: string | null | undefined,
    globalNegativePrompt: string | null | undefined,
    promptConstraints: PromptConstraints | null | undefined,
    episodeConfig?: EpisodeSanitizationConfig | null,
    seriesConfig?: SeriesSanitizationConfig | null,
    enableLazySanitize?: boolean,
    sanitizeEnabled?: boolean
): Promise<{
    action: string;
    characterDescription: string;
    dialogue: string | null;
    narration: string | null;
    globalNegativePrompt: string | null;
    promptConstraints: PromptConstraints | null;
}> {
    let sanitizedInputs = {
        action,
        characterDescription,
        dialogue: dialogue || null,
        narration: narration || null,
        globalNegativePrompt: globalNegativePrompt || null,
        promptConstraints: promptConstraints || null
    };

    if (!enableLazySanitize && sanitizeEnabled) {
        const { debug } = await import('@/lib/cli/utils/logger').catch(() => ({ debug: () => { } }));
        debug("[generatePanelImage] Pre-sanitizing inputs (enableLazySanitize = false)");

        const [sAction, sCharDesc, sDialogue, sNarration, sGlobalNegative, sConstraints] = await Promise.all([
            sanitizeGenerationText(action, episodeConfig, seriesConfig),
            sanitizeGenerationText(characterDescription, episodeConfig, seriesConfig),
            dialogue ? sanitizeGenerationText(dialogue, episodeConfig, seriesConfig) : Promise.resolve(null),
            narration ? sanitizeGenerationText(narration, episodeConfig, seriesConfig) : Promise.resolve(null),
            globalNegativePrompt ? sanitizeGenerationText(globalNegativePrompt, episodeConfig, seriesConfig) : Promise.resolve(null),
            promptConstraints ? sanitizePromptConstraints(promptConstraints, episodeConfig, seriesConfig) : Promise.resolve(null)
        ]);

        sanitizedInputs = {
            action: sAction || action,
            characterDescription: sCharDesc || characterDescription,
            dialogue: sDialogue || dialogue || null,
            narration: sNarration || narration || null,
            globalNegativePrompt: sGlobalNegative || globalNegativePrompt || null,
            promptConstraints: sConstraints || promptConstraints || null
        };
    }

    return sanitizedInputs;
}

/**
 * Check if error is a sensitive content error
 */
function isSensitiveContentError(error: Error): boolean {
    return !!(
        error.message?.includes("SensitiveContent") ||
        error.message?.includes("sensitive information") ||
        error.message?.includes("400")
    );
}

/**
 * Handle generation with retry on sensitive content error
 */
async function generateWithRetry<T>(
    generationFn: () => Promise<T>,
    retryFn: () => Promise<T>,
    options: {
        enableLazySanitize: boolean;
        sanitizeEnabled: boolean;
        episodeId?: string;
        targetModel: string;
        retryAttempt?: number;
        action: string;
    }
): Promise<T> {
    const startTime = Date.now();

    try {
        const result = await generationFn();
        const { debug } = await import('@/lib/cli/utils/logger').catch(() => ({ debug: () => { } }));
        const resultObj = result as { prompt?: string;[key: string]: unknown };
        debug(`[${options.action}] Generation successful. Result keys: ${Object.keys(resultObj).join(',')}`);
        await logImageAudit(
            options.episodeId,
            options.action,
            resultObj.prompt || "unknown",
            "Image generated",
            { model: options.targetModel, durationMs: Date.now() - startTime, attempt: options.retryAttempt }
        );
        return result;
    } catch (error) {
        const err = error as Error;

        // Check for sensitive content error
        if (isSensitiveContentError(err)) {
            // If we already pre-sanitized and still got an error, don't retry
            if (!options.enableLazySanitize || !options.sanitizeEnabled) {
                if (!options.sanitizeEnabled) {
                    console.warn(`[${options.action}] Content blocked but sanitization is disabled, cannot retry`);
                } else {
                    console.warn(`[${options.action}] Content blocked even after pre-sanitization`);
                }
                throw error;
            }

            console.warn(`[${options.action}] Sensitive content detected. Sanitizing inputs and retrying...`);

            try {
                const { debug } = await import('@/lib/cli/utils/logger').catch(() => ({ debug: () => { } }));
                debug(`[${options.action}] Retrying with sanitized content`);
                const retryStartTime = Date.now();
                const result = await retryFn();
                const retryResultObj = result as { prompt?: string;[key: string]: unknown };
                await logImageAudit(
                    options.episodeId,
                    options.action,
                    retryResultObj.prompt || "unknown",
                    "Image generated (retry)",
                    { model: options.targetModel, durationMs: Date.now() - retryStartTime, attempt: options.retryAttempt, sanitized: true }
                );
                return result;
            } catch (retryErr) {
                // Only log error message to avoid leaking base64 data
                const retryErrorMessage = retryErr instanceof Error ? retryErr.message : String(retryErr);
                console.error(`[${options.action}] Retry with sanitized content failed:`, retryErrorMessage);
                throw error; // Throw original error if retry fails
            }
        }

        throw error;
    }
}

/**
 * Get target model with high fidelity override support
 */
function getTargetModelWithHighFidelity(
    imageGenModel?: string,
    highFidelityOptions?: HighFidelityOptions | null
): string {
    let targetModel = getTargetModel(imageGenModel);

    if (highFidelityOptions?.enabled) {
        const hifiModel = getEffectiveModel("high_fidelity_image_generation", "high_fidelity_image");
        if (hifiModel) {
            targetModel = hifiModel;
        }
    }

    return targetModel;
}

/**
 * Build assemble payload input from panel generation parameters
 */
function buildAssemblePayloadInput(
    currentAction: string,
    currentCharDesc: string,
    currentDialogue: string | null,
    currentNarration: string | null,
    currentGlobalNegativePrompt: string | null,
    currentPromptConstraints: PromptConstraints | null,
    params: {
        emotion: string | null;
        cameraType: string | null;
        cameraAngle: string | null;
        charactersOnScreen?: string[] | null;
        characterConstraints?: CharacterConstraints | null;
        actionSemantic?: {
            category: string;
            phase: string;
            intensity: string;
            camera: string;
            fx_profile: string;
        } | null;
        styleContext?: StyleContext;
        retryAttempt?: number;
        referenceImageData?: string;
        sceneReferenceImageData?: string;
        previousPanelData?: string;
        sceneContext?: SceneContext | null;
        itemContexts?: Array<{
            name: string;
            description: string;
            referenceImage?: string;
        }> | null;
        panelCinematicPrompt: string | null;
        allCharacterRefs?: CharacterReferenceInput[] | null;
        imageGenModel?: string;
    }
): AssemblePayloadInput {
    return {
        action: currentAction,
        emotion: params.emotion,
        cameraType: params.cameraType,
        cameraAngle: params.cameraAngle,
        dialogue: currentDialogue,
        characterDescription: currentCharDesc,
        narration: currentNarration,
        charactersOnScreen: params.charactersOnScreen || null,
        characterConstraints: params.characterConstraints || null,
        promptConstraints: currentPromptConstraints,
        actionSemantic: params.actionSemantic,
        styleContext: params.styleContext,
        retryAttempt: params.retryAttempt,
        globalNegativePrompt: currentGlobalNegativePrompt,
        referenceImageData: params.referenceImageData,
        sceneReferenceImageData: params.sceneReferenceImageData,
        previousPanelData: params.previousPanelData,
        sceneContext: params.sceneContext,
        itemContexts: params.itemContexts,
        panelCinematicPrompt: params.panelCinematicPrompt,
        allCharacterRefs: params.allCharacterRefs || null,
        imageGenModel: params.imageGenModel
    };
}

/**
 * Generate panel cinematic prompt from parameters
 */
async function generatePanelCinematicPrompt(
    panelCinematicParams?: {
        timeOfDay?: string | null;
        focalLength?: string | null;
        depthOfField?: string | null;
    } | null
): Promise<string | null> {
    if (!panelCinematicParams) return null;

    const { getPanelCinematicPrompt } = await import('@/types/cinematic');
    return getPanelCinematicPrompt({
        timeOfDay: (panelCinematicParams.timeOfDay ?? undefined) as Parameters<typeof getPanelCinematicPrompt>[0]['timeOfDay'],
        focalLength: (panelCinematicParams.focalLength ?? undefined) as Parameters<typeof getPanelCinematicPrompt>[0]['focalLength'],
        depthOfField: (panelCinematicParams.depthOfField ?? undefined) as Parameters<typeof getPanelCinematicPrompt>[0]['depthOfField']
    });
}

/**
 * Sanitize panel generation inputs
 */
async function sanitizePanelInputs(
    action: string,
    characterDescription: string,
    dialogue: string | null | undefined,
    narration: string | null | undefined,
    episodeConfig?: EpisodeSanitizationConfig | null,
    seriesConfig?: SeriesSanitizationConfig | null
): Promise<{
    action: string;
    characterDescription: string;
    dialogue: string | null;
    narration: string | null;
}> {
    const [safeAction, safeCharDesc, safeDialogue, safeNarration] = await Promise.all([
        sanitizeGenerationText(action, episodeConfig, seriesConfig),
        sanitizeGenerationText(characterDescription, episodeConfig, seriesConfig),
        dialogue ? sanitizeGenerationText(dialogue, episodeConfig, seriesConfig) : Promise.resolve(null),
        narration ? sanitizeGenerationText(narration, episodeConfig, seriesConfig) : Promise.resolve(null)
    ]);

    return {
        action: safeAction || action,
        characterDescription: safeCharDesc || characterDescription,
        dialogue: safeDialogue || dialogue || null,
        narration: safeNarration || narration || null
    };
}

/**
 * Sanitize inputs for retry after sensitive content error
 */
async function sanitizeInputsForRetry(
    action: string,
    characterDescription: string,
    dialogue: string | null | undefined,
    narration: string | null | undefined,
    globalNegativePrompt: string | null | undefined,
    promptConstraints: PromptConstraints | null | undefined,
    episodeConfig?: EpisodeSanitizationConfig | null,
    seriesConfig?: SeriesSanitizationConfig | null
): Promise<{
    action: string;
    characterDescription: string;
    dialogue: string | null;
    narration: string | null;
    globalNegativePrompt: string | null;
    promptConstraints: PromptConstraints | null;
}> {
    const [rsAction, rsCharDesc, rsDialogue, rsNarration, rsGlobalNegative] = await Promise.all([
        sanitizeGenerationText(action, episodeConfig, seriesConfig),
        sanitizeGenerationText(characterDescription, episodeConfig, seriesConfig),
        dialogue ? sanitizeGenerationText(dialogue, episodeConfig, seriesConfig) : Promise.resolve(null),
        narration ? sanitizeGenerationText(narration, episodeConfig, seriesConfig) : Promise.resolve(null),
        globalNegativePrompt ? sanitizeGenerationText(globalNegativePrompt, episodeConfig, seriesConfig) : Promise.resolve(null)
    ]);

    const retrySanitizedConstraints = promptConstraints
        ? await sanitizePromptConstraints(promptConstraints, episodeConfig, seriesConfig)
        : null;

    return {
        action: rsAction || action,
        characterDescription: rsCharDesc || characterDescription,
        dialogue: rsDialogue || dialogue || null,
        narration: rsNarration || narration || null,
        globalNegativePrompt: rsGlobalNegative || globalNegativePrompt || null,
        promptConstraints: retrySanitizedConstraints
    };
}

/**
 * Wrapper for image generation with audit logging and timing
 */
async function generateImageWithAudit<T extends { prompt: string }>(
    generationFn: () => Promise<T>,
    options: {
        episodeId?: string;
        action: string;
        model: string;
        additionalMetadata?: Record<string, unknown>;
    }
): Promise<T> {
    const startTime = Date.now();
    const result = await generationFn();
    const durationMs = Date.now() - startTime;

    await logImageAudit(
        options.episodeId,
        options.action,
        result.prompt,
        "Image generated",
        {
            model: options.model,
            durationMs,
            ...options.additionalMetadata
        }
    );

    return result;
}

export async function generateReferenceImage(
    characterName: string,
    appearance: string,
    clothing: string,
    colors: string,
    styleContext: StyleContext,
    styleReferenceImages?: string[],
    imageGenModel?: string,
    improvementNote?: string,
    episodeId?: string,
    options?: {
        referenceType?: "style" | "character";
        outputInstruction?: string;
    }
): Promise<ImageGenerationResult> {
    const style = await composeStylePrompt(styleContext);

    // Merge improvement note into appearance if provided
    const finalAppearance = improvementNote
        ? `${appearance}。改进要求：${improvementNote}`
        : appearance;

    // Sanitize inputs in parallel
    const sanitized = await sanitizeTexts([
        { value: finalAppearance, key: "appearance" },
        { value: clothing, key: "clothing" },
        { value: colors, key: "colors" }
    ]);

    const safeAppearance = sanitized.appearance || finalAppearance;
    const safeClothing = sanitized.clothing || clothing;
    const safeColors = sanitized.colors || colors;

    // Get style reference configuration
    const styleRefConfig = getAIConfig().image_generation.style_reference;
    const maxImages = styleRefConfig?.max_images_for_character ?? styleReferenceImages?.length ?? 0;
    const featureExclusion = styleRefConfig?.feature_exclusion ?? true;
    const strength = (styleRefConfig?.strength ?? "light") as "light" | "medium" | "strong";

    // Prepare reference images
    const referenceImages = prepareStyleReferenceImages(styleReferenceImages, maxImages);
    const hasReferences = referenceImages && referenceImages.length > 0;

    // Build prompt
    const prompt = buildCharacterReferencePrompt(
        characterName,
        safeAppearance,
        safeClothing,
        safeColors,
        style,
        hasReferences || false,
        referenceImages?.length || 0,
        strength,
        featureExclusion,
        options?.referenceType,
        options?.outputInstruction
    );

    const targetModel = getTargetModel(imageGenModel);

    return generateImageWithAudit(
        async () => {
            const result = await unifiedAI.models.generateImage({
                prompt,
                referenceImages,
                usageContext: "character_reference",
                modelOverride: targetModel
            });

            return {
                imageData: result.imageData,
                mimeType: result.mimeType,
                prompt,
            };
        },
        {
            episodeId,
            action: "generate_character_ref",
            model: targetModel
        }
    );
}

/**
 * Edit an existing character reference image with improvement instructions
 */
export async function editReferenceImage(
    sourceImageData: string,
    editInstruction: string,
    styleContext?: StyleContext,
    imageEditModel?: string,
    episodeId?: string,
    options?: {
        preserveStructure?: boolean;
    }
): Promise<ImageGenerationResult> {
    const DEFAULT_EDIT_MODEL = getAIConfig().image_generation.default_edit_model;
    const targetModel = imageEditModel || DEFAULT_EDIT_MODEL;

    // Sanitize the edit instruction
    const safeInstruction = (await sanitizeGenerationText(editInstruction)) || editInstruction;

    // Optionally add style context to instruction
    let finalPrompt = safeInstruction;

    if (options?.preserveStructure === false) {
        // Flexible edit (allows cropping/zooming/composition change)
        finalPrompt = `${safeInstruction}`;
        if (styleContext) {
            const style = await composeStylePrompt(styleContext);
            finalPrompt += `\n风格要求：${style.positive}`;
        }
    } else {
        // Strict edit (default)
        if (styleContext) {
            const style = await composeStylePrompt(styleContext);
            finalPrompt = `保持原图人物、构图和细节完全不变，仅执行以下修改：${safeInstruction}。
注意：这是对现有图片的局部修改，不要重绘整个图片。
风格上下文：${style.positive}`;
        } else {
            finalPrompt = `保持原图人物、构图和细节完全不变，仅执行以下修改：${safeInstruction}。
注意：这是对现有图片的局部修改，不要重绘整个图片。`;
        }
    }

    console.log(`[editReferenceImage] Editing with instruction: "${finalPrompt}"`);

    return generateImageWithAudit(
        async () => {
            const result = await unifiedAI.models.editImage({
                sourceImage: sourceImageData,
                prompt: finalPrompt,
                modelOverride: targetModel,
                size: "adaptive",
                guidanceScale: 5.5
            });

            return {
                imageData: result.imageData,
                mimeType: result.mimeType,
                prompt: finalPrompt,
            };
        },
        {
            episodeId,
            action: "edit_character_ref",
            model: targetModel,
            additionalMetadata: { editInstruction }
        }
    );
}

export async function generateLocationImage(
    locationName: string,
    description?: string,
    setting?: string,
    mood?: string,
    styleContext?: StyleContext,
    imageGenModel?: string,
    aspectRatio?: string,
    episodeId?: string,
    styleReferenceImages?: string[]
): Promise<ImageGenerationResult> {
    const style = styleContext ? await composeStylePrompt(styleContext) : null;

    // Sanitize inputs in parallel
    const sanitized = await sanitizeTexts([
        { value: locationName, key: "name" },
        { value: description, key: "description" },
        { value: setting, key: "setting" },
        { value: mood, key: "mood" }
    ]);

    const safeName = sanitized.name || locationName;
    const safeDescription = sanitized.description || description;
    const safeSetting = sanitized.setting || setting;
    const safeMood = sanitized.mood || mood;

    // Prepare reference images
    const referenceImages = prepareStyleReferenceImages(styleReferenceImages);
    const hasReferences = referenceImages && referenceImages.length > 0;

    const prompt = buildLocationPrompt(
        safeName,
        safeDescription,
        safeSetting,
        safeMood,
        style,
        hasReferences || false,
        referenceImages?.length || 0
    );

    const targetAspectRatio = aspectRatio || getAIConfig().image_generation.default_aspect_ratio;
    const targetModel = getTargetModel(imageGenModel);

    return generateImageWithAudit(
        async () => {
            const result = await unifiedAI.models.generateImage({
                prompt,
                referenceImages,
                usageContext: "location_reference",
                modelOverride: targetModel,
                aspectRatio: targetAspectRatio
            });

            return {
                imageData: result.imageData,
                mimeType: result.mimeType,
                prompt,
            };
        },
        {
            episodeId,
            action: "generate_location_ref",
            model: targetModel
        }
    );
}

export async function generateSceneImage(
    description: string,
    setting?: string,
    mood?: string,
    styleContext?: StyleContext,
    imageGenModel?: string,
    aspectRatio?: string,
    episodeId?: string,
    styleReferenceImages?: string[]
): Promise<ImageGenerationResult> {
    const style = styleContext ? await composeStylePrompt(styleContext) : null;

    // Sanitize inputs in parallel
    const sanitized = await sanitizeTexts([
        { value: description, key: "description" },
        { value: setting, key: "setting" },
        { value: mood, key: "mood" }
    ]);

    const safeDescription = sanitized.description || description;
    const safeSetting = sanitized.setting || setting;
    const safeMood = sanitized.mood || mood;

    // Prepare reference images
    const referenceImages = prepareStyleReferenceImages(styleReferenceImages);
    const hasReferences = referenceImages && referenceImages.length > 0;

    const prompt = buildScenePrompt(
        safeDescription,
        safeSetting,
        safeMood,
        style,
        hasReferences || false,
        referenceImages?.length || 0
    );

    const targetAspectRatio = aspectRatio || getAIConfig().image_generation.default_aspect_ratio;
    const targetModel = getTargetModel(imageGenModel);

    const finalPrompt = style ? `${safeDescription}, ${style.positive} --ar ${aspectRatio || "16:9"}` : safeDescription;

    return generateImageWithAudit(
        async () => {
            const result = await unifiedAI.models.generateImage({
                prompt,
                referenceImages,
                usageContext: "scene_reference",
                modelOverride: targetModel,
                aspectRatio: targetAspectRatio
            });

            return {
                imageData: result.imageData,
                mimeType: result.mimeType,
                prompt: finalPrompt,
            };
        },
        {
            episodeId,
            action: "generate_scene",
            model: targetModel,
            additionalMetadata: {
                setting: setting || "none",
                mood: mood || "none"
            }
        }
    );
}

function strengthenPrompt(basePrompt: string, characterDescription: string, attempt: number): string {
    if (attempt === 1) return basePrompt;

    if (attempt === 2) {
        return basePrompt + `\n\nCRITICAL CONSISTENCY REQUIREMENT:
The character MUST maintain exact appearance matching: ${characterDescription}`;
    }

    return basePrompt + `\n\nMAXIMUM CONSISTENCY REQUIRED - FINAL ATTEMPT:
Character specification: ${characterDescription}
The character must look IDENTICAL to the reference in every aspect.`;
}

// Import CharacterConstraints from centralized location
import type { CharacterConstraints } from "@/lib/characters/forms";
export type { CharacterConstraints };

export type PromptConstraints = {
    positive?: string[] | null;
    negative?: string[] | null;
};

export interface CharacterReferenceInput {
    name: string;
    referenceImages: {
        data: string;
        type: string; // "portrait" | "sheet" | "other"
        label?: string;
    }[];
    isMain: boolean;
    // Character forms data (optional, for form selection)
    forms?: Array<{
        name: string;
        appearance: string;
        clothing: string;
        colors: string;
        isDefault?: boolean; // Added isDefault
        referenceImages: {
            data: string;
            type: string;
            label?: string;
        }[];
    }>;
    defaultForm?: {
        appearance: string;
        clothing: string;
        colors: string;
        referenceImages: {
            data: string;
            type: string;
            label?: string;
        }[];
    };
}

// ... lines 1400-1445

/**
 * Helper function to select the appropriate character form based on form mapping
 */
function selectCharacterForm(
    charRef: CharacterReferenceInput,
    formName: string | undefined
): {
    appearance: string;
    clothing: string;
    colors: string;
    referenceImages: Array<{ data: string; type: string }>;
} | null {
    // If no forms data or no form specified, use default (character-level data)
    // Actually, if formName is undefined, we SHOULD try to use the default form if available
    if (!charRef.forms || charRef.forms.length === 0) {
        return null;
    }

    // 1. Try to find the specific form by name if provided
    if (formName) {
        const form = charRef.forms.find(f => f.name === formName);
        if (form) {
            return {
                appearance: form.appearance,
                clothing: form.clothing,
                colors: form.colors,
                referenceImages: form.referenceImages,
            };
        }
    }

    // 2. Fallback: Find the form marked as default
    // This allows identifying the main form even if it's named "默认形态" or "Human Form"
    const defaultForm = charRef.forms.find(f => f.isDefault) || charRef.forms.find(f => f.name === "default");

    return defaultForm ? {
        appearance: defaultForm.appearance,
        clothing: defaultForm.clothing,
        colors: defaultForm.colors,
        referenceImages: defaultForm.referenceImages,
    } : null;
}

export interface HighFidelityOptions {
    enabled: boolean;
    resolution?: "1K" | "2K" | "4K";
}

export interface SceneContext {
    description?: string | null;
    mood?: string | null;
    location?: string | null;
}

export interface AssemblePayloadInput {
    action: string;
    emotion: string | null;
    cameraType: string | null;
    cameraAngle: string | null;
    dialogue: string | null;
    characterDescription: string;
    narration: string | null;
    charactersOnScreen?: string[] | null;
    characterConstraints?: CharacterConstraints | null;
    promptConstraints?: PromptConstraints | null;
    actionSemantic?: {
        category: string;
        phase: string;
        intensity: string;
        camera: string;
        fx_profile: string;
    } | null;
    styleContext?: StyleContext;
    retryAttempt?: number;
    globalNegativePrompt?: string | null;
    referenceImageData?: string;
    sceneReferenceImageData?: string;
    previousPanelData?: string;
    sceneContext?: SceneContext | null;
    itemContexts?: Array<{
        name: string;
        description: string;
        referenceImage?: string;
    }> | null;
    panelCinematicPrompt?: string | null;
    allCharacterRefs?: CharacterReferenceInput[] | null;
    imageGenModel?: string; // For creating targetModel string if needed by caller, but mostly for future use
}

export interface AssembledPayload {
    prompt: string;
    referenceImages: Array<{ data: string; mimeType: string; label: string }>;
}

/**
 * Shared function to assemble the full prompt and reference images for both Dry Run and Real Generation.
 * Ensures data consistency between preview and execution.
 */
export async function assembleGenerationPayload(input: AssemblePayloadInput): Promise<AssembledPayload> {
    const style = input.styleContext ? await composeStylePrompt(input.styleContext) : null;

    const { prompt } = await buildPanelPrompt(
        input.action,
        input.emotion,
        input.cameraType,
        input.cameraAngle,
        input.dialogue,
        input.characterDescription,
        input.narration,
        input.charactersOnScreen || null,
        input.characterConstraints || null,
        input.promptConstraints || null,
        input.actionSemantic,
        style,
        input.retryAttempt,
        input.globalNegativePrompt || null,
        input.sceneReferenceImageData,
        input.sceneContext,
        input.itemContexts,
        input.panelCinematicPrompt,
        input.styleContext
    );

    const images: Array<{ data: string; mimeType: string; label: string }> = [];
    let finalPrompt = prompt;

    // 1. Character References
    if (input.charactersOnScreen && input.charactersOnScreen.length > 0 && input.allCharacterRefs) {
        // Modern multi-character API
        const effectiveCamera = input.actionSemantic?.camera || input.cameraType;

        // Parse character forms mapping from characterConstraints
        const characterForms = input.characterConstraints?.characterForms || null;

        const selectedRefs = selectCharacterReferenceImages(
            input.allCharacterRefs,
            input.charactersOnScreen,
            effectiveCamera || null,
            input.dialogue || null,
            characterForms
        );
        images.push(...selectedRefs.images);

        if (selectedRefs.promptSuffix) {
            finalPrompt += selectedRefs.promptSuffix;
        }

        // If character forms are used, update character description with form-specific data
        if (selectedRefs.characterDescriptions && Object.keys(selectedRefs.characterDescriptions).length > 0) {
            // Note: This will be used in buildPanelPrompt if we pass it through
            // For now, we'll handle it in the prompt building phase
        }
    } else if (input.referenceImageData) {
        // Legacy single character API - maintained for CLI compatibility
        images.push({ data: input.referenceImageData, mimeType: "image/png", label: "ref_main" });
    }

    // 2. Scene Reference
    if (input.sceneReferenceImageData) {
        images.push({ data: input.sceneReferenceImageData, mimeType: "image/png", label: "ref_scene" });
    }

    // 3. Previous Panel Reference
    if (input.previousPanelData) {
        images.push({ data: input.previousPanelData, mimeType: "image/png", label: "ref_prev_panel" });
    }

    // 4. Item/Prop Reference
    if (input.itemContexts && input.itemContexts.length > 0) {
        input.itemContexts.forEach((item, idx) => {
            if (item.referenceImage) {
                images.push({ data: item.referenceImage, mimeType: "image/png", label: `ref_prop_${idx}` });
            }
        });
    }

    return {
        prompt: finalPrompt,
        referenceImages: images
    };
}

/**
 * Detect lighting conditions from scene description text
 * Returns null if no clear lighting indication, or the inferred timeOfDay value
 */
function detectLightingFromScene(action: string, sceneContext?: SceneContext | null): string | null {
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
async function adjustCinematicPromptForScene(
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

function calculateCameraPrompt(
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

// function selectCharacterForm removed to resolve duplicate

// Exported for Dry Run usage
export function selectCharacterReferenceImages(
    allCharacterRefs: CharacterReferenceInput[] | null | undefined,
    charactersOnScreen: string[] | null | undefined,
    cameraType: string | null | undefined,
    dialogue: string | null | undefined,
    characterForms?: { [characterName: string]: string } | null
): {
    images: Array<{ data: string; mimeType: string; label: string }>;
    promptSuffix: string;
    characterDescriptions?: { [characterName: string]: { appearance: string; clothing: string; colors: string } };
} {
    if (!allCharacterRefs || allCharacterRefs.length === 0 || !charactersOnScreen || charactersOnScreen.length === 0) {
        return { images: [], promptSuffix: "" };
    }

    const images: Array<{ data: string; mimeType: string; label: string }> = [];
    let promptSuffix = "";
    const characterDescriptions: { [characterName: string]: { appearance: string; clothing: string; colors: string } } = {};

    const visibleCharRefs = allCharacterRefs
        .filter(c => charactersOnScreen.includes(c.name))
        .slice(0, getAIConfig().image_generation.limits.max_character_references);

    visibleCharRefs.forEach((charRef, idx) => {
        // Check if this character has a form specified
        const formName = characterForms?.[charRef.name];
        const selectedForm = selectCharacterForm(charRef, formName);

        // --- Multi-Reference Hierarchy ---
        // 1. Specific Form References (if form selected)
        // 2. Default Form References (if form not found/selected)
        // 3. Top-level Character References (Final fallback)
        const referenceImages: Array<{ data: string; type: string; label?: string }> = (selectedForm?.referenceImages as any)
            || (charRef.defaultForm?.referenceImages as any)
            || charRef.referenceImages
            || [];

        // Store character description for prompt building
        if (selectedForm) {
            characterDescriptions[charRef.name] = {
                appearance: selectedForm.appearance,
                clothing: selectedForm.clothing,
                colors: selectedForm.colors,
            };
        } else if (charRef.defaultForm) {
            characterDescriptions[charRef.name] = {
                appearance: charRef.defaultForm.appearance,
                clothing: charRef.defaultForm.clothing,
                colors: charRef.defaultForm.colors,
            };
        }

        // --- Multi-Reference Strategy for All 5 Types ---

        // 1. Body/Structure (Three-View)
        // Priority: 'three_view' > 'sheet' (if it looks like a sheet/source)
        const bodyRef = referenceImages.find(img => img.type === "three_view")
            || referenceImages.find(img => img.type === "sheet" && (img.label?.includes("three_view") || img.label?.includes("sheet")));

        // 2. Face/Identity (Face Sheet)
        // Priority: 'sheet' > 'portrait'
        const faceRef = referenceImages.find(img => img.type === "sheet" && !img.label?.includes("three_view"))
            || referenceImages.find(img => img.type === "portrait")
            || referenceImages.find(img => img.type === "sheet"); // Fallback to any sheet

        // 3. Outfit Details (Clothing)
        const outfitRef = referenceImages.find(img => img.type === "outfit_design");

        // 4. Action/Pose (Motion)
        const actionRef = referenceImages.find(img => img.type === "action_pose");

        // 5. Item/Prop (Accessories)
        const itemRef = referenceImages.find(img => img.type === "item_design");

        const addedForThisChar = new Set<string>();

        // Helper to add image if unique
        const addRef = (img: { data: string; type: string; label?: string } | undefined, role: string) => {
            if (img && img.data && !addedForThisChar.has(img.data)) {
                images.push({
                    data: img.data,
                    mimeType: "image/png",
                    label: img.label || `ref_char_${idx}_${role}`
                });
                addedForThisChar.add(img.data);
                return true;
            }
            return false;
        };

        // Add in specific order for IP-Adapter importance
        // Body is crucial for structure
        addRef(bodyRef, "source");

        // Face is crucial for identity
        addRef(faceRef, "face");

        // Add auxiliary refs
        addRef(outfitRef, "outfit");
        addRef(actionRef, "pose");
        addRef(itemRef, "prop");

        // Fallback: If absolutely nothing found, try ANY image
        if (addedForThisChar.size === 0 && referenceImages.length > 0) {
            images.push({
                data: referenceImages[0].data,
                mimeType: "image/png",
                label: referenceImages[0].label || `ref_char_${idx}_fallback`
            });
        }
    });

    if (visibleCharRefs.length > 0) {
        promptSuffix += `\n\n[CHARACTER REFERENCE IMAGES]: `;

        // Build detailed usage instructions for the prompt
        visibleCharRefs.forEach((charRef, idx) => {
            const formName = characterForms?.[charRef.name];
            const selectedForm = selectCharacterForm(charRef, formName);
            const formLabel = formName ? ` (${formName} form)` : "";

            const referenceImages = selectedForm?.referenceImages
                || charRef.defaultForm?.referenceImages
                || charRef.referenceImages
                || [];

            promptSuffix += `\n - Character ${idx + 1}: "${charRef.name}${formLabel}"`;

            // Check what we actually have available to describe it
            if (referenceImages.find(i => i.type === "three_view")) {
                promptSuffix += `\n   * Body Reference provided: Use for body proportions and costume silhouette.`;
            }
            if (referenceImages.find(i => i.type === "sheet" || i.type === "portrait")) {
                promptSuffix += `\n   * Face Reference provided: Use for facial features, eye shape/color, and hair details.`;
            }
            if (referenceImages.find(i => i.type === "outfit_design")) {
                promptSuffix += `\n   * Outfit Detail Reference provided: Use for specific clothing textures and design elements.`;
            }
            if (referenceImages.find(i => i.type === "action_pose")) {
                promptSuffix += `\n   * Pose Reference provided: Use as inspiration for the character's dynamic action/pose.`;
            }
            if (referenceImages.find(i => i.type === "item_design")) {
                promptSuffix += `\n   * Item Reference provided: Ensure the character is interacting with or carrying the prop shown.`;
            }
        });

        promptSuffix += `\n\nIMPORTANT: Maintain strict visual consistency. Combine these references to create the final character.`;
    }

    return {
        images,
        promptSuffix,
        characterDescriptions: Object.keys(characterDescriptions).length > 0 ? characterDescriptions : undefined
    };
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
Scene: ${action}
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

export async function generatePanelImage(
    action: string,
    emotion: string | null,
    cameraType: string | null,
    cameraAngle: string | null,
    dialogue: string | null,
    characterDescription: string,
    referenceImageData?: string,
    sceneReferenceImageData?: string,
    previousPanelData?: string,
    actionSemantic?: {
        category: string;
        phase: string;
        intensity: string;
        camera: string;
        fx_profile: string;
    } | null,
    styleContext?: StyleContext,
    retryAttempt?: number,
    aspectRatio?: string,
    narration?: string | null,
    globalNegativePrompt?: string | null,
    promptConstraints?: PromptConstraints | null,
    characterConstraints?: CharacterConstraints | null,
    charactersOnScreen?: string[] | null,
    allCharacterRefs?: CharacterReferenceInput[] | null,
    highFidelityOptions?: HighFidelityOptions | null,
    imageGenModel?: string,
    sanitizationConfig?: {
        episode?: EpisodeSanitizationConfig | null;
        series?: SeriesSanitizationConfig | null;
    },
    episodeId?: string,
    sceneContext?: SceneContext | null,
    itemContexts?: Array<{
        name: string;
        description: string;
        referenceImage?: string; // Base64
    }> | null,
    // Panel-specific cinematic parameters
    panelCinematicParams?: {
        timeOfDay?: string | null;
        focalLength?: string | null;
        depthOfField?: string | null;
    } | null,
    overrides?: {
        prompt?: string;
        referenceImages?: Array<{ data: string; mimeType: string; label: string }>;
    }
): Promise<ImageGenerationResult> {
    const panelCinematicPrompt = await generatePanelCinematicPrompt(panelCinematicParams);

    // Helper to run generation
    const executeGeneration = async (
        currentAction: string,
        currentCharDesc: string,
        currentDialogue: string | null,
        currentNarration: string | null,
        currentGlobalNegativePrompt: string | null,
        currentPromptConstraints: PromptConstraints | null
    ) => {
        let assembled: AssembledPayload;

        if (overrides?.prompt) {
            assembled = {
                prompt: overrides.prompt,
                referenceImages: overrides?.referenceImages || []
            };

            // If prompt is overridden but references are not, re-assemble to get standard references
            if (!overrides.referenceImages) {
                const payloadInput = buildAssemblePayloadInput(
                    currentAction,
                    currentCharDesc,
                    currentDialogue,
                    currentNarration,
                    currentGlobalNegativePrompt,
                    currentPromptConstraints,
                    {
                        emotion,
                        cameraType,
                        cameraAngle,
                        charactersOnScreen,
                        characterConstraints,
                        actionSemantic,
                        styleContext,
                        retryAttempt,
                        referenceImageData,
                        sceneReferenceImageData,
                        previousPanelData,
                        sceneContext,
                        itemContexts,
                        panelCinematicPrompt,
                        allCharacterRefs,
                        imageGenModel
                    }
                );
                const standardMap = await assembleGenerationPayload(payloadInput);
                assembled.referenceImages = standardMap.referenceImages;
            } else {
                assembled.referenceImages = overrides.referenceImages;
            }
        } else {
            const payloadInput = buildAssemblePayloadInput(
                currentAction,
                currentCharDesc,
                currentDialogue,
                currentNarration,
                currentGlobalNegativePrompt,
                currentPromptConstraints,
                {
                    emotion,
                    cameraType,
                    cameraAngle,
                    charactersOnScreen,
                    characterConstraints,
                    actionSemantic,
                    styleContext,
                    retryAttempt,
                    referenceImageData,
                    sceneReferenceImageData,
                    previousPanelData,
                    sceneContext,
                    itemContexts,
                    panelCinematicPrompt,
                    allCharacterRefs,
                    imageGenModel
                }
            );
            assembled = await assembleGenerationPayload(payloadInput);

            // Apply reference override even if prompt is not overridden (unlikely case but possible)
            if (overrides?.referenceImages) {
                assembled.referenceImages = overrides.referenceImages;
            }
        }

        const targetModel = getTargetModelWithHighFidelity(imageGenModel, highFidelityOptions);
        const resolution = highFidelityOptions?.enabled ? highFidelityOptions.resolution : undefined;

        const result = await unifiedAI.models.generateImage({
            prompt: assembled.prompt,
            referenceImages: assembled.referenceImages.length > 0 ? assembled.referenceImages : undefined,
            usageContext: "panel",
            resolution,
            aspectRatio: aspectRatio || getAIConfig().image_generation.default_aspect_ratio,
            modelOverride: targetModel
        });

        return {
            imageData: result.imageData,
            mimeType: result.mimeType,
            prompt: assembled.prompt,
        };
    };

    // Get sanitization configuration
    const sanitizeConfig = await getSanitizationConfig(sanitizationConfig);

    // Pre-sanitize if lazy sanitize is disabled AND sanitization is enabled
    const sanitizedInputs = await preSanitizePanelInputs(
        action,
        characterDescription,
        dialogue,
        narration,
        globalNegativePrompt,
        promptConstraints,
        sanitizeConfig.episodeConfig,
        sanitizeConfig.seriesConfig,
        sanitizeConfig.enableLazySanitize,
        sanitizeConfig.sanitizeEnabled
    );

    const targetModel = getTargetModel(imageGenModel);

    // Generate with retry on sensitive content error
    return generateWithRetry(
        () => executeGeneration(
            sanitizedInputs.action,
            sanitizedInputs.characterDescription,
            sanitizedInputs.dialogue,
            sanitizedInputs.narration,
            sanitizedInputs.globalNegativePrompt,
            sanitizedInputs.promptConstraints
        ),
        async () => {
            const sanitized = await sanitizeInputsForRetry(
                action,
                characterDescription,
                dialogue,
                narration,
                globalNegativePrompt,
                promptConstraints,
                sanitizeConfig.episodeConfig,
                sanitizeConfig.seriesConfig
            );
            return executeGeneration(
                sanitized.action,
                sanitized.characterDescription,
                sanitized.dialogue || null,
                sanitized.narration || null,
                sanitized.globalNegativePrompt || null,
                sanitized.promptConstraints
            );
        },
        {
            enableLazySanitize: sanitizeConfig.enableLazySanitize,
            sanitizeEnabled: sanitizeConfig.sanitizeEnabled,
            episodeId,
            targetModel,
            retryAttempt,
            action: "generate_panel"
        }
    );
}

/**
 * Prepares the generation context (prompt, inputs) without executing the API call.
 * This is used for "Dry Run" preview.
 */
export async function preparePanelGenerationContext(
    action: string,
    emotion: string | null,
    cameraType: string | null,
    cameraAngle: string | null,
    dialogue: string | null,
    characterDescription: string,
    referenceImageData?: string,
    sceneReferenceImageData?: string,
    previousPanelData?: string,
    actionSemantic?: {
        category: string;
        phase: string;
        intensity: string;
        camera: string;
        fx_profile: string;
    } | null,
    styleContext?: StyleContext,
    aspectRatio?: string,
    narration?: string | null,
    globalNegativePrompt?: string | null,
    promptConstraints?: PromptConstraints | null,
    characterConstraints?: CharacterConstraints | null,
    charactersOnScreen?: string[] | null,
    allCharacterRefs?: CharacterReferenceInput[] | null,
    imageGenModel?: string,
    sceneContext?: SceneContext | null,
    itemContexts?: Array<{
        name: string;
        description: string;
        referenceImage?: string;
    }> | null,
    panelCinematicParams?: {
        timeOfDay?: string | null;
        focalLength?: string | null;
        depthOfField?: string | null;
    } | null
) {
    const style = styleContext ? await composeStylePrompt(styleContext) : null;
    const targetModel = getTargetModel(imageGenModel);

    const panelCinematicPrompt = await generatePanelCinematicPrompt(panelCinematicParams);

    // Sanitize inputs for Dry Run preview
    const sanitized = await sanitizePanelInputs(action, characterDescription, dialogue, narration);

    const assembled = await assembleGenerationPayload({
        action: sanitized.action,
        emotion,
        cameraType,
        cameraAngle,
        dialogue: sanitized.dialogue,
        characterDescription: sanitized.characterDescription,
        narration: sanitized.narration,
        charactersOnScreen: charactersOnScreen || null,
        characterConstraints: characterConstraints || null,
        promptConstraints: promptConstraints || null,
        actionSemantic,
        styleContext,
        globalNegativePrompt: globalNegativePrompt ?? null,
        referenceImageData,
        sceneReferenceImageData,
        previousPanelData,
        sceneContext,
        itemContexts,
        panelCinematicPrompt,
        allCharacterRefs: allCharacterRefs || null,
        imageGenModel
    });

    const targetAspectRatio = aspectRatio || getAIConfig().image_generation.default_aspect_ratio;
    const inputs = buildDryRunInputs(targetAspectRatio, assembled.referenceImages);

    return {
        prompt: assembled.prompt,
        referenceImages: assembled.referenceImages,
        model: targetModel,
        aspectRatio: targetAspectRatio,
        styleContext: style,
        inputs
    };
}

/**
 * Prepares location generation context (prompt, reference images) without executing the API call.
 * Used for "Dry Run" preview.
 */
export async function prepareLocationGenerationContext(
    locationName: string,
    description?: string,
    setting?: string,
    mood?: string,
    styleContext?: StyleContext,
    styleReferenceImages?: string[],
    imageGenModel?: string,
    aspectRatio?: string
) {
    const style = styleContext ? await composeStylePrompt(styleContext) : null;

    // Sanitize inputs in parallel
    const sanitized = await sanitizeTexts([
        { value: locationName, key: "name" },
        { value: description, key: "description" },
        { value: setting, key: "setting" },
        { value: mood, key: "mood" }
    ]);

    const safeName = sanitized.name || locationName;
    const safeDescription = sanitized.description || description;
    const safeSetting = sanitized.setting || setting;
    const safeMood = sanitized.mood || mood;

    // Prepare reference images
    const referenceImages = prepareStyleReferenceImages(styleReferenceImages);
    const hasReferences = referenceImages && referenceImages.length > 0;

    const prompt = buildLocationPrompt(
        safeName,
        safeDescription,
        safeSetting,
        safeMood,
        style,
        hasReferences || false,
        referenceImages?.length || 0
    );

    const targetAspectRatio = aspectRatio || getAIConfig().image_generation.default_aspect_ratio;
    const targetModel = getTargetModel(imageGenModel);
    const finalReferenceImages = referenceImages || [];
    const inputs = buildDryRunInputs(targetAspectRatio, finalReferenceImages);

    return {
        prompt,
        referenceImages: finalReferenceImages,
        model: targetModel,
        aspectRatio: targetAspectRatio,
        styleContext: style,
        inputs
    };
}

/**
 * Prepares scene generation context (prompt, reference images) without executing the API call.
 * Used for "Dry Run" preview.
 */
export async function prepareSceneGenerationContext(
    description: string,
    setting?: string,
    mood?: string,
    styleContext?: StyleContext,
    styleReferenceImages?: string[],
    imageGenModel?: string,
    aspectRatio?: string
) {
    const style = styleContext ? await composeStylePrompt(styleContext) : null;

    // Sanitize inputs in parallel
    const sanitized = await sanitizeTexts([
        { value: description, key: "description" },
        { value: setting, key: "setting" },
        { value: mood, key: "mood" }
    ]);

    const safeDescription = sanitized.description || description;
    const safeSetting = sanitized.setting || setting;
    const safeMood = sanitized.mood || mood;

    // Prepare reference images
    const referenceImages = prepareStyleReferenceImages(styleReferenceImages);
    const hasReferences = referenceImages && referenceImages.length > 0;

    const prompt = buildScenePrompt(
        safeDescription,
        safeSetting,
        safeMood,
        style,
        hasReferences || false,
        referenceImages?.length || 0
    );

    const targetAspectRatio = aspectRatio || getAIConfig().image_generation.default_aspect_ratio;
    const targetModel = getTargetModel(imageGenModel);
    const finalReferenceImages = referenceImages || [];
    const inputs = buildDryRunInputs(targetAspectRatio, finalReferenceImages);

    return {
        prompt,
        referenceImages: finalReferenceImages,
        model: targetModel,
        aspectRatio: targetAspectRatio,
        styleContext: style,
        inputs
    };
}

/**
 * Prepares item generation context (prompt, reference images) without executing the API call.
 * Used for "Dry Run" preview.
 */
export async function prepareItemGenerationContext(
    itemName: string,
    description: string,
    category: string,
    styleContext: StyleContext,
    styleReferenceImages?: string[],
    imageGenModel?: string,
    generationType?: "single" | "sheet"
) {
    const style = await composeStylePrompt(styleContext);
    const safeDescription = (await sanitizeGenerationText(description)) || description;

    // Prepare reference images
    const referenceImages = prepareStyleReferenceImages(styleReferenceImages);
    const hasReferences = referenceImages && referenceImages.length > 0;
    const isReferenceSheet = generationType === "sheet";

    const prompt = buildItemPrompt(
        itemName,
        safeDescription,
        category,
        style,
        hasReferences || false,
        referenceImages?.length || 0,
        isReferenceSheet
    );

    const targetModel = getTargetModel(imageGenModel);
    const targetAspectRatio = isReferenceSheet
        ? getAIConfig().image_generation.reference_sheet_aspect_ratio
        : getAIConfig().image_generation.default_aspect_ratio;
    const finalReferenceImages = referenceImages || [];
    const inputs = buildDryRunInputs(targetAspectRatio, finalReferenceImages, {
        generationType: generationType || "single"
    });

    return {
        prompt,
        referenceImages: finalReferenceImages,
        model: targetModel,
        aspectRatio: targetAspectRatio,
        styleContext: style,
        inputs
    };
}

/**
 * Prepares character generation context (prompt, reference images) without executing the API call.
 * Used for "Dry Run" preview.
 */
export async function prepareCharacterGenerationContext(
    characterName: string,
    appearance: string,
    clothing: string,
    colors: string,
    styleContext: StyleContext,
    styleReferenceImages?: string[],
    imageGenModel?: string,
    improvementNote?: string,
    options?: {
        outputInstruction?: string;
    }
) {
    const style = await composeStylePrompt(styleContext);

    // Merge improvement note into appearance if provided
    const finalAppearance = improvementNote
        ? `${appearance}。改进要求：${improvementNote}`
        : appearance;

    // Sanitize inputs in parallel
    const sanitized = await sanitizeTexts([
        { value: finalAppearance, key: "appearance" },
        { value: clothing, key: "clothing" },
        { value: colors, key: "colors" }
    ]);

    const safeAppearance = sanitized.appearance || finalAppearance;
    const safeClothing = sanitized.clothing || clothing;
    const safeColors = sanitized.colors || colors;

    // Get style reference configuration
    const styleRefConfig = getAIConfig().image_generation.style_reference;
    const maxImages = styleRefConfig?.max_images_for_character ?? styleReferenceImages?.length ?? 0;
    const featureExclusion = styleRefConfig?.feature_exclusion ?? true;
    const strength = (styleRefConfig?.strength ?? "light") as "light" | "medium" | "strong";

    // Prepare reference images
    const referenceImages = prepareStyleReferenceImages(styleReferenceImages, maxImages);
    const hasReferences = referenceImages && referenceImages.length > 0;

    const prompt = buildCharacterReferencePrompt(
        characterName,
        safeAppearance,
        safeClothing,
        safeColors,
        style,
        hasReferences || false,
        referenceImages?.length || 0,
        strength,
        featureExclusion,
        "style", // referenceType defaults to style here as we don't have existing char images usually
        options?.outputInstruction
    );

    const targetModel = getTargetModel(imageGenModel);
    const finalReferenceImages = referenceImages || [];
    const inputs = buildDryRunInputs("", finalReferenceImages, {
        imageType: "sheet" // Default to sheet for character references
    });

    return {
        prompt,
        referenceImages: finalReferenceImages,
        model: targetModel,
        styleContext: style,
        inputs
    };
}


export async function generateEndFrameImage(
    startFrameData: string,
    action: string,
    cameraMotion: string | null,
    characterDescription: string,
    styleContext?: StyleContext,
    aspectRatio?: string,
    imageGenModel?: string,
    enrichment?: EndFrameEnrichment,
    duration?: number,
    keyframeContext?: KeyframeGenerationContext,
    episodeId?: string
): Promise<ImageGenerationResult> {
    const motionPromptMap = getAIConfig().image_generation.camera_motion;

    const motionHint = cameraMotion ? motionPromptMap[cameraMotion] || cameraMotion : "Subtle natural movement";

    const thresholds = getAIConfig().image_generation.end_frame;
    let changeIntensity = "moderate";
    let changeDescription = "noticeable visual changes";
    if (duration && duration >= thresholds.duration_threshold_significant) {
        changeIntensity = "significant";
        changeDescription = "substantial visual progression showing clear before/after difference";
    } else if (duration && duration >= thresholds.duration_threshold_moderate) {
        changeIntensity = "moderate";
        changeDescription = "clear visual changes in pose, expression, or composition";
    } else if (duration && duration < thresholds.duration_threshold_subtle) {
        changeIntensity = "subtle";
        changeDescription = "subtle but perceptible changes";
    }

    const actionDescription = enrichment?.reasoning || action;
    const safeActionDescription = (await sanitizeGenerationText(actionDescription)) || actionDescription;
    const safeCharacterDescription = (await sanitizeGenerationText(characterDescription)) || characterDescription;

    let semanticHint = "";
    if (enrichment?.actionSemantic) {
        const { intensity, category, phase } = enrichment.actionSemantic;
        semanticHint = `\nAction Semantics: ${category} action at ${intensity} intensity, currently in ${phase} phase.`;
    }

    let keyframePhaseHint = "";
    const keyframeRatio = keyframeContext && typeof keyframeContext.timeRatio === "number"
        ? keyframeContext.timeRatio
        : null;
    if (keyframeRatio !== null) {
        const ratio = keyframeRatio;
        if (ratio < 0.3) {
            keyframePhaseHint = "\nKeyframe Position: EARLY - Show the beginning/buildup of the motion sequence.";
        } else if (ratio < 0.7) {
            keyframePhaseHint = "\nKeyframe Position: MIDDLE - Show peak intensity/action climax.";
        } else {
            keyframePhaseHint = "\nKeyframe Position: LATE - Show completion/resolution of the action.";
        }
    }

    let stagingHint = "";
    if (enrichment?.staging) {
        const { foreground, midground, background } = enrichment.staging;
        const parts = [];
        if (foreground) parts.push(`Foreground: ${foreground}`);
        if (midground) parts.push(`Midground: ${midground}`);
        if (background) parts.push(`Background: ${background}`);
        if (parts.length > 0) {
            stagingHint = `\nScene Layers: ${parts.join("; ")}`;
        }
    }

    let lightingHint = "";
    if (enrichment?.lighting) {
        const { time, tone, key, fill, rim } = enrichment.lighting;
        const parts = [];
        if (time) parts.push(`Time: ${time}`);
        if (tone) parts.push(`Tone: ${tone}`);
        if (key) parts.push(`Key: ${key}`);
        if (fill) parts.push(`Fill: ${fill}`);
        if (rim) parts.push(`Rim: ${rim}`);
        if (parts.length > 0) {
            lightingHint = `\nLighting/Time: ${parts.join("; ")}`;
        }
    }

    const changeRequirement = cameraMotion === "static"
        ? `Keep the same composition but introduce ${changeDescription} that match the time position.`
        : `Introduce ${changeDescription} that reflect the camera movement and action progression for this time position. The frame must be visually distinct from the start frame.`;

    const style = styleContext ? await composeStylePrompt(styleContext) : null;
    const isEndFrame = keyframeRatio !== null ? keyframeRatio >= 0.999 : true;
    const keyframeKind = isEndFrame ? "END FRAME" : "KEYFRAME";
    const timePosition = keyframeRatio !== null
        ? `${Math.round(keyframeRatio * 100)}%${typeof keyframeContext?.timeSec === "number" ? ` (${keyframeContext.timeSec}s)` : ""}${typeof duration === "number" ? ` of ${duration}s` : ""}`
        : null;
    const completionRequirement = isEndFrame
        ? "Show the state AFTER the action/camera movement is complete."
        : "Show the state at this time position within the action/camera movement (not necessarily complete).";

    let prompt = `Generate the ${keyframeKind} for video motion interpolation.

Reference: Start Frame (provided image)
Action Context: ${safeActionDescription}
Camera Movement: ${motionHint}
Change Intensity: ${changeIntensity.toUpperCase()}
${timePosition ? `Time Position: ${timePosition}` : ""}${semanticHint}${keyframePhaseHint}${stagingHint}${lightingHint}

Character: ${safeCharacterDescription}

Key Requirements:
1. Match the Start Frame's art style and character appearance precisely
2. ${completionRequirement}
3. ${changeRequirement}
4. The visual difference must be clear enough for smooth video interpolation
5. Maintain high consistency while ensuring distinct visual progression
6. ${getStrictNegativePrompt()}
7. ${getStrictNoTextInstruction()}`;

    if (style) {
        prompt += `\n\nStyle: ${style.positive}.\nAvoid: ${style.negative}.`;
    }

    const images = [{ data: startFrameData, mimeType: "image/png", label: "start_frame" }];

    const aspect = aspectRatio || getAIConfig().image_generation.default_aspect_ratio;

    const targetModel = getTargetModel(imageGenModel);
    const startTime = Date.now();

    const result = await unifiedAI.models.generateImage({
        prompt,
        referenceImages: images,
        usageContext: "end_frame",
        modelOverride: targetModel,
        aspectRatio: aspect
    });

    const res = {
        imageData: result.imageData,
        mimeType: result.mimeType,
        prompt,
    };
    await logImageAudit(episodeId, "generate_end_frame", prompt, "Image generated", { model: targetModel, durationMs: Date.now() - startTime });
    return res;
}

export interface ItemGenerationOptions {
    asReferenceSheet?: boolean;
}

export async function generateItemImage(
    itemName: string,
    description: string,
    category: string,
    styleContext: StyleContext,
    imageGenModel?: string,
    episodeId?: string,
    options?: ItemGenerationOptions,
    styleReferenceImages?: string[]
): Promise<ImageGenerationResult> {
    const style = await composeStylePrompt(styleContext);
    const safeDescription = (await sanitizeGenerationText(description)) || description;

    // Prepare reference images
    const referenceImages = prepareStyleReferenceImages(styleReferenceImages);
    const hasReferences = referenceImages && referenceImages.length > 0;

    // Build prompt based on type and reference presence
    const isReferenceSheet = options?.asReferenceSheet;

    const prompt = buildItemPrompt(
        itemName,
        safeDescription,
        category,
        style,
        hasReferences || false,
        referenceImages?.length || 0,
        isReferenceSheet
    );

    const targetModel = getTargetModel(imageGenModel);
    const aspectRatio = isReferenceSheet
        ? getAIConfig().image_generation.reference_sheet_aspect_ratio
        : undefined;

    return generateImageWithAudit(
        async () => {
            const result = await unifiedAI.models.generateImage({
                prompt,
                referenceImages,
                modelOverride: targetModel,
                aspectRatio
            });

            return {
                imageData: result.imageData,
                mimeType: result.mimeType,
                prompt,
            };
        },
        {
            episodeId,
            action: "generate_reference_item",
            model: targetModel,
            additionalMetadata: { isReferenceSheet }
        }
    );
}
