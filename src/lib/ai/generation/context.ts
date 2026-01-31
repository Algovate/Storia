
import { getAIConfig } from "@/lib/config/server";
import { composeStylePrompt, type StyleContext } from "@/lib/style/composer";
import type {
    AssemblePayloadInput,
    AssembledPayload,
    CharacterConstraints,
    CharacterReferenceInput,
    PromptConstraints,
    SceneContext,
    HighFidelityOptions // used if needed by callers, but maybe not here?
} from "./types";
import {
    buildPanelPrompt,
    buildDryRunInputs,
    buildLocationPrompt,
    buildItemStyleReferenceInstructions,
    buildScenePrompt,
    buildItemPrompt,
    buildCharacterReferencePrompt
} from "./prompts";
import {
    sanitizePanelInputs,
    sanitizeTexts,
    prepareStyleReferenceImages,
    getTargetModel,
    generatePanelCinematicPrompt
} from "./utils";
import { sanitizeGenerationText } from "../generationSanitizer";

/**
 * Build assemble payload input from panel generation parameters
 * (Moved from original file, was a local helper)
 */
export function buildAssemblePayloadInput(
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
    // This allows identifying the main form even if it's marked as default
    const defaultForm = charRef.forms.find(f => f.isDefault) || charRef.forms.find(f => f.name === "default");

    return defaultForm ? {
        appearance: defaultForm.appearance,
        clothing: defaultForm.clothing,
        colors: defaultForm.colors,
        referenceImages: defaultForm.referenceImages,
    } : null;
}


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
        // Note: This optimization was present in original but effectively unused as prompt building happens before this.
        // We'll keep it as is.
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
