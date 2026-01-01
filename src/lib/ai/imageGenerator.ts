import {
    genAI,
    MODEL_CONFIG,
    IMAGE_GENERATION_CONFIG,
    ImageGenerationResult,
    extractImageFromResponse,
    buildContentArray,
} from "../geminiConfig";

export async function generateReferenceImage(
    characterName: string,
    appearance: string,
    clothing: string,
    colors: string,
    styleReferenceImageData?: string
): Promise<ImageGenerationResult> {
    let prompt = `Create a character reference sheet for a manga/anime style character:
Name: ${characterName}
Appearance: ${appearance}
Clothing: ${clothing}
Colors: ${colors}

Style: Clean manga/anime character design, front-facing portrait, white background, professional character sheet for animation production. Make it cute and expressive.`;

    if (styleReferenceImageData) {
        prompt = `Create a character reference sheet for a manga/anime style character:
Name: ${characterName}
Appearance: ${appearance}
Clothing: ${clothing}
Colors: ${colors}

IMPORTANT: Match the exact art style, line quality, coloring technique, and visual treatment of the reference character image provided.

Style: Clean manga/anime character design, front-facing portrait, white background, professional character sheet for animation production. Make it cute and expressive.`;
    }

    const images = styleReferenceImageData
        ? [{ data: styleReferenceImageData, mimeType: "image/png" }]
        : undefined;

    const contents = buildContentArray(prompt, images);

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
    comicMode?: string
): Promise<ImageGenerationResult> {
    let prompt = `Create a background/environment illustration for a manga/comic scene.

Scene description: ${description}`;

    if (setting) prompt += `\nLocation: ${setting}`;
    if (mood) prompt += `\nMood/Atmosphere: ${mood}`;

    prompt += `\n\nStyle: ${comicMode === "action" ? "Dynamic, high-contrast manga background with dramatic lighting" : "Clean, atmospheric manga/anime background illustration"}.
  
Requirements:
- NO characters or people in the image
- Focus on environment, architecture, and atmosphere
- Establish the visual tone and lighting for this scene
- Professional quality background art suitable for comic panels`;

    const contents = buildContentArray(prompt);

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
    comicMode?: string,
    retryAttempt?: number,
    usePreviousPanel?: boolean,
    aspectRatio?: string,
    narration?: string | null,
    imageStyle?: string | null,
    globalNegativePrompt?: string | null,
    promptConstraints?: PromptConstraints | null,
    characterConstraints?: CharacterConstraints | null,
    charactersOnScreen?: string[] | null
): Promise<ImageGenerationResult> {
    const shouldUsePreviousPanel = usePreviousPanel !== false && previousPanelData !== undefined;

    let prompt = `Create a manga/comic panel:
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

    // Mode-specific styling
    if (comicMode === "action" && actionSemantic) {
        prompt += `\n\nAction Comic Mode:
- Action category: ${actionSemantic.category}
- Intensity: ${actionSemantic.intensity}
- Dynamic composition: Emphasize movement and impact`;
    } else if (comicMode === "industrial") {
        // Industrial mode: PRD 6.2 - 工业化/可读性优先，不追求插画精度
        prompt += `\n\nIndustrial Comic Style (PRD 6.2 compliant):
- Clean, simplified linework - prioritize readability over detail
- Manga-style B&W or light color palette, avoid complex shading
- Clear silhouettes and high contrast for quick scanning
- Minimal background detail - focus on character action
- Production-ready, storyboard-grade quality
- Consistent visual language suitable for rapid iteration`;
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

    // Style guidance based on mode or custom style
    if (imageStyle) {
        prompt += `\n\nCustom Style: ${imageStyle}. Ensure the visual style strictly adheres to this description.`;
    } else if (comicMode === "industrial") {
        prompt += `\n\nStyle: Clean manga panel, simplified linework, high readability. B&W or light color only. Focus on clarity over artistic detail.`;
    } else {
        prompt += `\n\nStyle: Professional manga panel, clean lines, expressive. Maintain consistency with the reference character design.`;
    }

    if (sceneReferenceImageData) {
        prompt += `\nIMPORTANT: Use the provided scene reference image for the background/environment. Adapt the angle/perspective as needed for the shot, but keep the architectural/environmental details consistent.`;
    }

    prompt += `\n\nNEGATIVE PROMPT / RESTRICTIONS:
- NO text, NO speech bubbles, NO dialogue boxes, NO captions
- NO sound effects text, NO subtitles
- The image must be completely text-free`;

    if (globalNegativePrompt) {
        prompt += `\nAVOID: ${globalNegativePrompt}`;
    }

    const negativeConstraints = [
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
    if (referenceImageData) images.push({ data: referenceImageData, mimeType: "image/png" });
    if (sceneReferenceImageData) images.push({ data: sceneReferenceImageData, mimeType: "image/png" });
    if (shouldUsePreviousPanel && previousPanelData) {
        images.push({ data: previousPanelData, mimeType: "image/png" });
    }

    const contents = buildContentArray(prompt, images.length > 0 ? images : undefined);

    // Use provided aspect ratio or fall back to config default
    const targetAspectRatio = aspectRatio || IMAGE_GENERATION_CONFIG.aspectRatio;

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

export async function generateEndFrameImage(
    startFrameData: string,
    action: string,
    cameraMotion: string | null,
    characterDescription: string,
    comicMode?: string,
    imageStyle?: string | null,
    aspectRatio?: string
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

    if (imageStyle) {
        prompt += `\nStyle: ${imageStyle}`;
    }
    if (comicMode) {
        prompt += `\nMode: ${comicMode}`;
    }

    const images = [{ data: startFrameData, mimeType: "image/png" }];
    const contents = buildContentArray(prompt, images);

    const aspect = aspectRatio || IMAGE_GENERATION_CONFIG.aspectRatio;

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
