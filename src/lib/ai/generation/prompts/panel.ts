import {
    buildBaseNegativePrompt,
    buildSceneContextPrompt,
    buildCharacterContextHints,
    buildItemContextsPrompt,
    buildStyleContextPrompt,
    buildNegativeConstraintsPrompt
} from "./common";
import { getAIConfig } from "@/lib/config/server";
import type { CharacterConstraints, PromptConstraints, SceneContext } from "../types";
import type { StyleContext } from "@/lib/style/composer";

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
        return basePrompt + `\\n\\nCRITICAL CONSISTENCY REQUIREMENT:
The character MUST maintain exact appearance matching: ${characterDescription}`;
    }

    return basePrompt + `\\n\\nMAXIMUM CONSISTENCY REQUIRED - FINAL ATTEMPT:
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
        prompt += `\\nCharacters on screen: ${charactersOnScreen.join(", ")}`;
    }

    if (characterConstraints?.includeOnly && characterConstraints.includeOnly.length > 0) {
        prompt += `\\nInclude ONLY these characters: ${characterConstraints.includeOnly.join(", ")}`;
    }

    if (promptConstraints?.positive && promptConstraints.positive.length > 0) {
        prompt += `\\nMust include: ${promptConstraints.positive.join(", ")}`;
    }

    if (emotion) prompt += `\\nEmotion: ${emotion}`;

    const cameraPrompt = calculateCameraPrompt(actionSemantic, cameraType, cameraAngle);
    if (cameraPrompt) prompt += `\\n${cameraPrompt}`;

    if (dialogue) {
        prompt += `\\nCharacter Acting Context: The character is saying lines implying "${dialogue}"\\n(Instruction: Depict the appropriate facial expression and body language matching this line. DO NOT generate speech bubbles or text.)`;
    }

    // Add action semantic
    if (actionSemantic) {
        prompt += `\\n\\nAction Emphasis:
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
        prompt += `\\n\\nStyle: ${style.positive}.
Avoid: ${style.negative}.`;
    }

    // Adjust cinematic prompt based on scene description to avoid conflicts
    const adjustedCinematicPrompt = panelCinematicPrompt
        ? await adjustCinematicPromptForScene(panelCinematicPrompt, action, sceneContext)
        : null;

    if (adjustedCinematicPrompt) {
        prompt += `\\nCinematic Shot: ${adjustedCinematicPrompt}`;
    }

    if (sceneReferenceImageData) {
        prompt += `\\nIMPORTANT: Use the provided scene reference image for the background/environment. Adapt the angle/perspective as needed for the shot, but keep the architectural/environmental details consistent.`;
    }

    // Add negative prompt section
    prompt += `\\n\\nNEGATIVE PROMPT / RESTRICTIONS:
- ${buildBaseNegativePrompt()}`;

    // Add negative constraints
    prompt += buildNegativeConstraintsPrompt(globalNegativePrompt, style, promptConstraints, characterConstraints);

    // Strengthen prompt on retry
    if (retryAttempt && retryAttempt > 1) {
        prompt = strengthenPrompt(prompt, characterDescription, retryAttempt);
    }

    return { prompt, images: [] }; // Images are handled separately in the main function but prompt structure needs to be consistent
}
