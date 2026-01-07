
import {
    IMAGE_GENERATION_CONFIG,
    ImageGenerationResult,
} from "../geminiConfig";
import { getEffectiveModel } from "@/lib/config/server";
import { DEFAULT_IMAGE_MODEL } from "@/lib/constants";
import { composeStylePrompt, type StyleContext } from "@/lib/style/composer";
import type { EndFrameEnrichment, EndFrameChainContext } from "@/types/chain";
import { unifiedAI } from "./unifiedClient";
import { ImageUsageContext } from "@/lib/ai/providers/types";


/**
 * Helper to determine model override from input string
 */
function getTargetModel(imageGenModel?: string): string {
    // Use provided model or default
    const targetModel = imageGenModel || DEFAULT_IMAGE_MODEL;
    return targetModel;
}


export async function generateReferenceImage(
    characterName: string,
    appearance: string,
    clothing: string,
    colors: string,
    styleContext: StyleContext,
    styleReferenceImageData?: string,
    imageGenModel?: string
): Promise<ImageGenerationResult> {
    const style = composeStylePrompt(styleContext);
    let prompt = `Create a character reference sheet.
Name: ${characterName}
Appearance: ${appearance}
Clothing: ${clothing}
Colors: ${colors}

Style: ${style.positive}.
Avoid: ${style.negative}.
Create a professional character design sheet including three views: Front view, Side view, and Back view. Full body character reference.`;

    if (styleReferenceImageData) {
        prompt = `Create a character reference sheet.
Name: ${characterName}
Appearance: ${appearance}
Clothing: ${clothing}
Colors: ${colors}

IMPORTANT: Match the exact art style, line quality, coloring technique, and visual treatment of the reference character image provided.

Style: ${style.positive}.
Avoid: ${style.negative}.
Create a professional character design sheet including three views: Front view, Side view, and Back view. Full body character reference.`;
    }

    const referenceImages = styleReferenceImageData
        ? [{ data: styleReferenceImageData, mimeType: "image/png", label: "style_ref" }]
        : undefined;

    const targetModel = getTargetModel(imageGenModel);

    const result = await unifiedAI.models.generateImage({
        prompt,
        referenceImages,
        usageContext: "character_reference",
        modelOverride: targetModel
        // Note: aspectRatio not specified - adapter will use model defaults
        // Character references are typically square by default
    });

    return {
        imageData: result.imageData,
        mimeType: result.mimeType,
        prompt,
    };
}


export async function generateSceneImage(
    description: string,
    setting?: string,
    mood?: string,
    styleContext?: StyleContext,
    imageGenModel?: string,
    aspectRatio?: string
): Promise<ImageGenerationResult> {
    const style = styleContext ? composeStylePrompt(styleContext) : null;
    let prompt = `Create a background/environment illustration for a scene.

Scene description: ${description}`;

    if (setting) prompt += `\nLocation: ${setting}`;
    if (mood) prompt += `\nMood/Atmosphere: ${mood}`;

    if (style) {
        prompt += `\n\nStyle: ${style.positive}.
Avoid: ${style.negative}.`;
    }
    prompt += `
  
Requirements:
- NO characters or people in the image
- Focus on environment, architecture, and atmosphere
- Establish the visual tone and lighting for this scene
- Professional quality background art suitable for story panels`;

    const targetAspectRatio = aspectRatio || IMAGE_GENERATION_CONFIG.aspectRatio;
    const targetModel = getTargetModel(imageGenModel);

    const result = await unifiedAI.models.generateImage({
        prompt,
        usageContext: "scene_reference",
        modelOverride: targetModel,
        aspectRatio: targetAspectRatio
    });

    return {
        imageData: result.imageData,
        mimeType: result.mimeType,
        prompt,
    };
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

export type CharacterConstraints = {
    includeOnly?: string[];
    exclude?: string[];
};

export type PromptConstraints = {
    positive?: string[];
    negative?: string[];
};

export interface CharacterReferenceInput {
    name: string;
    // referenceImageData: string; // DEPRECATED in favor of images array
    referenceImages: {
        data: string;
        type: string; // "portrait" | "sheet" | "other"
    }[];
    isMain: boolean;
}

export interface HighFidelityOptions {
    enabled: boolean;
    resolution?: "1K" | "2K" | "4K";
}

function calculateCameraPrompt(
    actionSemantic: { camera: string } | null | undefined,
    cameraType: string | null,
    cameraAngle: string | null
): string {
    const effectiveCamera = actionSemantic?.camera || cameraType;
    const cameraAngleDescriptions: Record<string, string> = {
        "eye-level": "eye level shot",
        "high-angle": "high angle shot (looking down)",
        "low-angle": "low angle shot (looking up, character appears powerful)",
        "dutch": "dutch angle (tilted, creates tension)",
        "bird-eye": "bird's eye view (looking straight down)",
        "worm-eye": "worm's eye view (extreme low angle)",
    };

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

function selectCharacterReferenceImages(
    allCharacterRefs: CharacterReferenceInput[] | null | undefined,
    charactersOnScreen: string[] | null | undefined,
    cameraType: string | null | undefined,
    dialogue: string | null | undefined
): { images: Array<{ data: string; mimeType: string; label: string }>; promptSuffix: string } {
    if (!allCharacterRefs || allCharacterRefs.length === 0 || !charactersOnScreen || charactersOnScreen.length === 0) {
        return { images: [], promptSuffix: "" };
    }

    const images: Array<{ data: string; mimeType: string; label: string }> = [];
    let promptSuffix = "";

    // Context clues
    const isCloseUp = cameraType?.toLowerCase().includes("close") || cameraType?.toLowerCase().includes("bust");
    const preferredType = (isCloseUp || dialogue) ? "portrait" : "sheet";

    const visibleCharRefs = allCharacterRefs
        .filter(c => charactersOnScreen.includes(c.name))
        .slice(0, 5); // Nano Banana Pro limit: 5 human refs

    visibleCharRefs.forEach((charRef, idx) => {
        // Select the best image from the array
        let selectedImage = charRef.referenceImages.find(img => img.type === preferredType);

        // Fallback: If preferred not found, use "sheet"
        if (!selectedImage) {
            selectedImage = charRef.referenceImages.find(img => img.type === "sheet");
        }

        // Fallback: Use ANY image
        if (!selectedImage && charRef.referenceImages.length > 0) {
            selectedImage = charRef.referenceImages[0];
        }

        if (selectedImage) {
            images.push({
                data: selectedImage.data,
                mimeType: "image/png",
                label: `ref_char_${idx}`
            });
        }
    });

    if (visibleCharRefs.length > 0) {
        promptSuffix += `\n\n[CHARACTER REFERENCE IMAGES]: `;
        visibleCharRefs.forEach((charRef, idx) => {
            promptSuffix += `\n - Reference Image ${idx + 1}: "${charRef.name}" - Use this as the definitive visual reference for ${charRef.name}'s appearance, outfit, and features.`;
        });
        promptSuffix += `\n\nIMPORTANT: Each character MUST look identical to their respective reference image. Maintain strict visual consistency.`;
    }

    return { images, promptSuffix };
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
    usePreviousPanel?: boolean,
    aspectRatio?: string,
    narration?: string | null,
    globalNegativePrompt?: string | null,
    promptConstraints?: PromptConstraints | null,
    characterConstraints?: CharacterConstraints | null,
    charactersOnScreen?: string[] | null,
    allCharacterRefs?: CharacterReferenceInput[] | null,
    highFidelityOptions?: HighFidelityOptions | null,
    imageGenModel?: string
): Promise<ImageGenerationResult> {
    const shouldUsePreviousPanel = usePreviousPanel !== false && previousPanelData !== undefined;
    const style = styleContext ? composeStylePrompt(styleContext) : null;

    let prompt = `Create a storyboard panel image:
Scene: ${action}
Character: ${characterDescription}`;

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

    // Build camera description with shot type and angle
    // Build camera description with shot type and angle
    const effectiveCamera = actionSemantic?.camera || cameraType;
    const cameraPrompt = calculateCameraPrompt(actionSemantic, cameraType, cameraAngle);
    if (cameraPrompt) prompt += `\n${cameraPrompt}`;

    // Handle dialogue or narration
    if (narration) {
        // Narration scenes: focus on visual storytelling
        prompt += `\nStory Context (VISUAL REFERENCE ONLY): ${narration}\n(Note: This is for atmosphere. DO NOT render text/caption.)`;
    } else if (dialogue) {
        // Dialogue: focus on expression
        prompt += `\nCharacter Acting Context: The character is saying lines implying "${dialogue}"\n(Instruction: Depict the appropriate facial expression and body language matching this line. DO NOT generate speech bubbles or text.)`;
    }

    // Action emphasis when provided
    if (actionSemantic) {
        prompt += `\n\nAction Emphasis:
- Action category: ${actionSemantic.category}
- Intensity: ${actionSemantic.intensity}
- Dynamic composition: Emphasize movement and impact`;
    }

    // Enhance prompt based on character attributes in description
    if (characterDescription.includes('Profession:')) {
        prompt += `\n\nCharacter Context: Consider the character's profession when depicting their appearance, posture, and any relevant props or accessories.`;
    }
    if (characterDescription.includes('Story role:')) {
        prompt += `\n\nNarrative Context: The character's story role should influence their visual presence and expression in the scene.`;
    }
    if (characterDescription.includes('Personality:')) {
        prompt += `\n\nPersonality Expression: Reflect the character's personality in their facial expression, body language, and overall demeanor.`;
    }

    if (style) {
        prompt += `\n\nStyle: ${style.positive}.
Avoid: ${style.negative}.`;
    }

    if (sceneReferenceImageData) {
        prompt += `\nIMPORTANT: Use the provided scene reference image for the background/environment. Adapt the angle/perspective as needed for the shot, but keep the architectural/environmental details consistent.`;
    }

    prompt += `\n\nNEGATIVE PROMPT / RESTRICTIONS:
- NO text, NO speech bubbles, NO dialogue boxes, NO captions
- NO sound effects text, NO subtitles
- The image must be completely text-free`;

    const negativeConstraints = [
        globalNegativePrompt,
        style?.negative,
        ...(promptConstraints?.negative || []),
        ...(characterConstraints?.exclude || []),
    ].filter(Boolean);

    if (negativeConstraints.length > 0) {
        prompt += `\nAVOID: ${negativeConstraints.join(", ")}`;
    }

    if (retryAttempt && retryAttempt > 1) {
        prompt = strengthenPrompt(prompt, characterDescription, retryAttempt);
    }

    const images: Array<{ data: string; mimeType?: string; label?: string }> = [];

    // Select reference images
    if (charactersOnScreen && charactersOnScreen.length > 0) {
        const selectedRefs = selectCharacterReferenceImages(
            allCharacterRefs,
            charactersOnScreen,
            effectiveCamera,
            dialogue
        );
        images.push(...selectedRefs.images);

        if (selectedRefs.promptSuffix) {
            prompt += selectedRefs.promptSuffix;
        }
    } else {
        // Legacy/Single Main Character flow (fallback)
        if (referenceImageData) {
            images.push({ data: referenceImageData, mimeType: "image/png", label: "ref_main" });
        }
    }

    if (sceneReferenceImageData) {
        images.push({ data: sceneReferenceImageData, mimeType: "image/png", label: "ref_scene" });
    }

    if (shouldUsePreviousPanel && previousPanelData) {
        images.push({ data: previousPanelData, mimeType: "image/png", label: "ref_prev_panel" });
    }

    const targetAspectRatio = aspectRatio || IMAGE_GENERATION_CONFIG.aspectRatio;

    let targetModel = getTargetModel(imageGenModel);

    // Determines final model override including High Fidelity logic
    if (highFidelityOptions?.enabled) {
        // Could call getEffectiveModel("high_fidelity_image_generation") logic if unifiedClient doesn't do it.
        // For now, let's look up the model ID for HiFi
        const hifiModel = getEffectiveModel("high_fidelity_image_generation", "high_fidelity_image");
        if (hifiModel) {
            targetModel = hifiModel;
        }
    }

    const result = await unifiedAI.models.generateImage({
        prompt,
        referenceImages: images.length > 0 ? images : undefined,
        usageContext: "panel",
        resolution: highFidelityOptions?.enabled ? highFidelityOptions.resolution : undefined,
        aspectRatio: targetAspectRatio,
        modelOverride: targetModel
    });

    return {
        imageData: result.imageData,
        mimeType: result.mimeType,
        prompt,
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
    chainContext?: EndFrameChainContext
): Promise<ImageGenerationResult> {
    const motionPromptMap: Record<string, string> = {
        "zoom_in": "The camera executes a zoom in. The subject should appear noticeably closer/larger.",
        "zoom_out": "The camera executes a zoom out. The subject should appear noticeably further/smaller.",
        "pan_left": "The camera pans left. The scene composition shifts to the right.",
        "pan_right": "The camera pans right. The scene composition shifts to the left.",
        "shake": "Dynamic camera shake effect. The angle is askew, conveying movement or impact.",
        "static": "Static shot with subtle changes in pose, expression, or lighting.",
    };

    const motionHint = cameraMotion ? motionPromptMap[cameraMotion] || cameraMotion : "Subtle natural movement";

    let changeIntensity = "moderate";
    let changeDescription = "noticeable visual changes";
    if (duration && duration >= 30) {
        changeIntensity = "significant";
        changeDescription = "substantial visual progression showing clear before/after difference";
    } else if (duration && duration >= 15) {
        changeIntensity = "moderate";
        changeDescription = "clear visual changes in pose, expression, or composition";
    } else if (duration && duration < 8) {
        changeIntensity = "subtle";
        changeDescription = "subtle but perceptible changes";
    }

    const actionDescription = enrichment?.reasoning || action;

    let semanticHint = "";
    if (enrichment?.actionSemantic) {
        const { intensity, category, phase } = enrichment.actionSemantic;
        semanticHint = `\nAction Semantics: ${category} action at ${intensity} intensity, currently in ${phase} phase.`;
    }

    let chainPhaseHint = "";
    if (chainContext?.isInChain && chainContext.progressRatio !== undefined) {
        const ratio = chainContext.progressRatio;
        if (ratio < 0.3) {
            chainPhaseHint = "\nChain Position: EARLY - Show the beginning/buildup of the motion sequence.";
        } else if (ratio < 0.7) {
            chainPhaseHint = "\nChain Position: MIDDLE - Show peak intensity/action climax.";
        } else {
            chainPhaseHint = "\nChain Position: LATE - Show completion/resolution of the action.";
        }
        if (chainContext.chainHeadAction) {
            chainPhaseHint += `\nOverall Action: ${chainContext.chainHeadAction}`;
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

    const changeRequirement = cameraMotion === "static"
        ? `Keep the same composition but introduce ${changeDescription} in pose, expression, lighting, or scene elements.`
        : `Introduce ${changeDescription} that reflect the camera movement and action progression. The end frame must be visually distinct from the start frame.`;

    const style = styleContext ? composeStylePrompt(styleContext) : null;
    let prompt = `Generate the END FRAME for video motion interpolation.

Reference: Start Frame (provided image)
Action Context: ${actionDescription}
Camera Movement: ${motionHint}
Change Intensity: ${changeIntensity.toUpperCase()}
${semanticHint}${chainPhaseHint}${stagingHint}

Character: ${characterDescription}

Key Requirements:
1. Match the Start Frame's art style and character appearance precisely
2. Show the state AFTER the action/camera movement is complete
3. ${changeRequirement}
4. The visual difference must be clear enough for smooth video interpolation
5. Maintain high consistency while ensuring distinct visual progression`;

    if (style) {
        prompt += `\n\nStyle: ${style.positive}.\nAvoid: ${style.negative}.`;
    }

    const images = [{ data: startFrameData, mimeType: "image/png", label: "start_frame" }];

    const aspect = aspectRatio || IMAGE_GENERATION_CONFIG.aspectRatio;

    const targetModel = getTargetModel(imageGenModel);

    const result = await unifiedAI.models.generateImage({
        prompt,
        referenceImages: images,
        usageContext: "end_frame",
        modelOverride: targetModel,
        aspectRatio: aspect
    });

    return {
        imageData: result.imageData,
        mimeType: result.mimeType,
        prompt,
    };
}
