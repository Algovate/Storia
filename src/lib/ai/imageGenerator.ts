import {
    genAI,
    MODEL_CONFIG,
    IMAGE_GENERATION_CONFIG,
    ImageGenerationResult,
    extractImageFromResponse,
    buildContentArray,
} from "../geminiConfig";
import { composeStylePrompt, type StyleContext } from "@/lib/styleComposer";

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
Front-facing portrait, white background, professional character sheet.`;

    if (styleReferenceImageData) {
        prompt = `Create a character reference sheet.
Name: ${characterName}
Appearance: ${appearance}
Clothing: ${clothing}
Colors: ${colors}

IMPORTANT: Match the exact art style, line quality, coloring technique, and visual treatment of the reference character image provided.

Style: ${style.positive}.
Avoid: ${style.negative}.
Front-facing portrait, white background, professional character sheet.`;
    }

    const images = styleReferenceImageData
        ? [{ data: styleReferenceImageData, mimeType: "image/png" }]
        : undefined;

    const contents = buildContentArray(prompt, images);

    // Check if we should use Doubao adapter
    if (imageGenModel === "doubao") {
        const { getImageAdapter } = await import("@/lib/imageAdapters");
        const adapter = getImageAdapter("doubao");

        const adapterReferenceImages = images?.map((img, idx) => ({
            data: img.data,
            mimeType: img.mimeType,
            label: `style_ref_${idx}`,
        }));

        const result = await adapter.generate({
            prompt,
            referenceImages: adapterReferenceImages,
            aspectRatio: IMAGE_GENERATION_CONFIG.aspectRatio,
        });

        return {
            imageData: result.imageData,
            mimeType: result.mimeType,
        };
    }

    // Default: Use Gemini
    const response = await genAI.models.generateContent({
        model: MODEL_CONFIG.imageGeneration,
        contents,
        config: {
            responseModalities: ["Text", "Image"],
            imageConfig: { aspectRatio: IMAGE_GENERATION_CONFIG.aspectRatio },
        },
    });

    const imageResult = extractImageFromResponse(response);
    if (!imageResult) {
        throw new Error("No image generated in response");
    }

    return imageResult;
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

    const contents = buildContentArray(prompt);
    const targetAspectRatio = aspectRatio || IMAGE_GENERATION_CONFIG.aspectRatio;

    // Check if we should use Doubao adapter
    if (imageGenModel === "doubao") {
        const { getImageAdapter } = await import("@/lib/imageAdapters");
        const adapter = getImageAdapter("doubao");

        const result = await adapter.generate({
            prompt,
            aspectRatio: targetAspectRatio,
        });

        return {
            imageData: result.imageData,
            mimeType: result.mimeType,
        };
    }

    // Default: Use Gemini
    const response = await genAI.models.generateContent({
        model: MODEL_CONFIG.imageGeneration,
        contents,
        config: {
            responseModalities: ["Text", "Image"],
            imageConfig: { aspectRatio: targetAspectRatio },
        },
    });

    const imageResult = extractImageFromResponse(response);
    if (!imageResult) {
        throw new Error("No image generated in response");
    }

    return imageResult;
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

/**
 * Character reference input for multi-character consistency
 * Nano Banana Pro supports up to 5 human reference images
 */
export interface CharacterReferenceInput {
    name: string;
    referenceImageData: string;
    isMain: boolean;
}

/**
 * High-fidelity generation options using Nano Banana Pro
 */
export interface HighFidelityOptions {
    enabled: boolean;
    resolution?: "1K" | "2K" | "4K";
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
    // The characterDescription already includes profession, storyRole, personality, and description
    // Add contextual guidance based on these attributes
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

    const images: Array<{ data: string; mimeType?: string }> = [];

    // Multi-character reference support: inject all visible characters' reference images
    // Nano Banana Pro supports up to 5 human reference images for character consistency
    if (allCharacterRefs && allCharacterRefs.length > 0 && charactersOnScreen && charactersOnScreen.length > 0) {
        const visibleCharRefs = allCharacterRefs
            .filter(c => charactersOnScreen.includes(c.name))
            .slice(0, 5); // Nano Banana Pro limit: 5 human refs

        for (const charRef of visibleCharRefs) {
            images.push({ data: charRef.referenceImageData, mimeType: "image/png" });
        }

        // Add reference image labeling to prompt for better consistency
        if (visibleCharRefs.length > 0) {
            prompt += `\n\n[CHARACTER REFERENCE IMAGES]:`;
            visibleCharRefs.forEach((charRef, idx) => {
                prompt += `\n- Reference Image ${idx + 1}: "${charRef.name}" - Use this as the definitive visual reference for ${charRef.name}'s appearance, outfit, and features.`;
            });
            prompt += `\n\nIMPORTANT: Each character MUST look identical to their respective reference image. Maintain strict visual consistency.`;
        }
    } else {
        // Fallback to single reference image (legacy behavior)
        if (referenceImageData) images.push({ data: referenceImageData, mimeType: "image/png" });
    }

    // Scene reference image (object reference - counts towards 6 object refs in Nano Banana Pro)
    if (sceneReferenceImageData) images.push({ data: sceneReferenceImageData, mimeType: "image/png" });

    // Previous panel for continuity
    if (shouldUsePreviousPanel && previousPanelData) {
        images.push({ data: previousPanelData, mimeType: "image/png" });
    }

    const contents = buildContentArray(prompt, images.length > 0 ? images : undefined);

    // Use provided aspect ratio or fall back to config default
    const targetAspectRatio = aspectRatio || IMAGE_GENERATION_CONFIG.aspectRatio;

    // Check if we should use Doubao adapter
    if (imageGenModel === "doubao") {
        // Use Doubao adapter for image generation
        const { getImageAdapter } = await import("@/lib/imageAdapters");
        const adapter = getImageAdapter("doubao");

        // Prepare reference images for adapter
        const adapterReferenceImages = images.map((img, idx) => ({
            data: img.data,
            mimeType: img.mimeType,
            label: `ref_${idx}`,
        }));

        const result = await adapter.generate({
            prompt,
            referenceImages: adapterReferenceImages.length > 0 ? adapterReferenceImages : undefined,
            aspectRatio: targetAspectRatio,
            resolution: highFidelityOptions?.resolution,
        });

        return {
            imageData: result.imageData,
            mimeType: result.mimeType,
        };
    }

    // Default: Use Gemini for image generation
    // Select model and resolution based on high-fidelity mode
    const useHighFidelity = highFidelityOptions?.enabled ?? false;
    const modelToUse = useHighFidelity
        ? MODEL_CONFIG.highFidelityImageGeneration
        : MODEL_CONFIG.imageGeneration;

    // Build image config with optional resolution for high-fidelity mode
    const imageConfig: { aspectRatio: string; imageSize?: string } = { aspectRatio: targetAspectRatio };
    if (useHighFidelity && highFidelityOptions?.resolution) {
        imageConfig.imageSize = highFidelityOptions.resolution;
    }

    const response = await genAI.models.generateContent({
        model: modelToUse,
        contents,
        config: {
            responseModalities: ["Text", "Image"],
            imageConfig,
        },
    });

    const imageResult = extractImageFromResponse(response);
    if (!imageResult) {
        throw new Error("No image generated in response");
    }

    return imageResult;
}

export async function generateEndFrameImage(
    startFrameData: string,
    action: string,
    cameraMotion: string | null,
    characterDescription: string,
    styleContext?: StyleContext,
    aspectRatio?: string,
    imageGenModel?: string
): Promise<ImageGenerationResult> {
    const motionPromptMap: Record<string, string> = {
        "zoom_in": "The camera calculates a zoom in. The subject should appear slightly closer/larger.",
        "zoom_out": "The camera calculates a zoom out. The subject should appear slightly further/smaller.",
        "pan_left": "The camera pans left. The scene shifts slightly to the right.",
        "pan_right": "The camera pans right. The scene shifts slightly to the left.",
        "shake": "Dynamic camera shake. The angle might be slightly askew implies movement.",
        "static": "Static shot. Very subtle movement or change in expression.",
    };

    const motionHint = cameraMotion ? motionPromptMap[cameraMotion] || cameraMotion : "Subtle movement";
    const changeRequirement = cameraMotion === "static"
        ? "Keep the same composition but introduce a subtle, noticeable change in pose, expression, lighting, or small object placement."
        : "Introduce a visible change that reflects the camera movement or action; avoid returning the exact same frame.";

    const style = styleContext ? composeStylePrompt(styleContext) : null;
    let prompt = `Generate the END FRAME for a motion interpolation.
Reference Image: Start Frame (Provided)
Action Context: ${action}
Camera Movement: ${motionHint}

Character: ${characterDescription}

Requirements:
- Match the Start Frame's style and character details closely, but do not duplicate the image 1:1.
- Represents the state AFTER the camera movement/action is complete.
- ${changeRequirement}
- This image will be used as the last keyframe for video generation.
- High consistency is critical.`;

    if (style) {
        prompt += `\nStyle: ${style.positive}. Avoid: ${style.negative}.`;
    }

    const images = [{ data: startFrameData, mimeType: "image/png" }];
    const contents = buildContentArray(prompt, images);

    const aspect = aspectRatio || IMAGE_GENERATION_CONFIG.aspectRatio;

    // Check if we should use Doubao adapter
    if (imageGenModel === "doubao") {
        const { getImageAdapter } = await import("@/lib/imageAdapters");
        const adapter = getImageAdapter("doubao");

        const adapterReferenceImages = images.map((img, idx) => ({
            data: img.data,
            mimeType: img.mimeType,
            label: `start_frame_${idx}`,
        }));

        const result = await adapter.generate({
            prompt,
            referenceImages: adapterReferenceImages,
            aspectRatio: aspect,
        });

        return {
            imageData: result.imageData,
            mimeType: result.mimeType,
        };
    }

    // Default: Use Gemini
    const response = await genAI.models.generateContent({
        model: MODEL_CONFIG.imageGeneration,
        contents,
        config: {
            responseModalities: ["Text", "Image"],
            imageConfig: { aspectRatio: aspect },
        },
    });

    const imageResult = extractImageFromResponse(response);
    if (!imageResult) {
        throw new Error("No image generated for end frame");
    }

    return imageResult;
}
