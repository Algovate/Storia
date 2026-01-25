import prisma from "@/lib/infra/db";
import { generatePanelImage, type CharacterReferenceInput, type HighFidelityOptions, type SceneContext } from "@/lib/ai/imageGenerator";
import { saveImageToFile, generateThumbnail } from "@/lib/image/operations";
import { calculateImageSimilarity, type SimilarityResult } from "@/lib/ai/visionAnalysis";
import {
    loadPublicImageAsBase64,
    loadPublicImageAsBase64WithTransform,
    type ImageTransformOptions,
    type Base64ImageResult,
} from "@/lib/image/operations";
import { analyzeActionSemantic } from "@/lib/story/actionPlanner";
import { applyComicFX, type FXConfig, type FXType } from "@/lib/style/comicFxEngine";
import { type ConsistencyProfile } from "@/lib/style/consistencyProfiles";
import { getAIConfig } from "@/lib/config/server";
import { type StyleContext, shouldAnalyzeAction } from "@/lib/style/composer";
import type { Character, ReferenceImage, Panel, Scene, EpisodeItem, SeriesItem } from "@prisma/client";
import { updateEpisodeStatusFromPanels } from "@/lib/panels/utils";
import { getSceneLocationSetting, getSceneMood } from "@/lib/scene/utils";

// Types
// ReferenceImage from query (excludes imageData for performance)
type ReferenceImageFromQuery = {
    id: string;
    characterId: string;
    imageUrl: string;
    thumbnailUrl: string | null;
    imageType: string;
    isConfirmed: boolean;
    createdAt: Date;
};

export type CharacterWithRef = Character & { 
    referenceImages: ReferenceImageFromQuery[];
    forms?: Array<{
        id: string;
        name: string;
        appearance: string;
        clothing: string;
        colors: string;
        isDefault: boolean;
        order: number;
        referenceImages: Array<{
            id: string;
            imageUrl: string;
            thumbnailUrl: string | null;
            imageType: string;
            isConfirmed: boolean;
            createdAt: Date;
        }>;
    }>;
};

// Scene reference image type (matches Prisma SceneReferenceImage model)
interface SceneRefImage {
    id: string;
    sceneId: string;
    imageUrl: string;
    thumbnailUrl: string | null;
    imageData: Uint8Array | null;
    isConfirmed: boolean;
    createdAt: Date;
}

// Minimal EpisodeLocation type to avoid circular dependencies if full type is complex
// or just match what Prisma returns
interface SimpleEpisodeLocation {
    id: string;
    name: string;
    setting: string | null;
    mood: string | null;
    imageUrl: string | null;
}

export type PanelWithScene = Panel & {
    scene: (Scene & {
        referenceImage: SceneRefImage | null;
        episodeLocation: SimpleEpisodeLocation | null;
        items: EpisodeItem[];

    }) | null;
    items?: EpisodeItem[];
    seriesItem?: SeriesItem | null;
};

export interface PanelGenerationResult {
    panelId: string;
    imageUrl: string | null;
    attempts: number;
    similarityScore: number;
    status: string;
    errorMessage?: string;
    imagePrompt?: string | null;
}

export interface ConsistencyCheckResult {
    passed: boolean;
    characterPass: boolean;
    colorPass: boolean;
    continuityPass: boolean;
    rejectionReason: string | null;
    needsManualReview: boolean;
    successInfo: string | null;
    similarityResult: SimilarityResult;
    continuitySimilarityResult: SimilarityResult | null;
}

// Re-export CharacterConstraints from centralized location
import type { CharacterConstraints } from "@/lib/characters/forms";

type PromptConstraints = {
    positive?: string[];
    negative?: string[];
};

function parseFxConfig(raw: string | null | undefined): FXConfig[] | null {
    if (!raw) return null;
    try {
        const parsed = JSON.parse(raw);
        if (!Array.isArray(parsed)) return null;
        const validTypes: FXType[] = ["speed_lines", "impact_burst", "explosion", "energy_glow"];
        const normalized = parsed
            .map((item) => {
                if (!item || typeof item !== "object") return null;
                const type = validTypes.includes(item.type) ? item.type : null;
                if (!type) return null;
                const strength = Number.isFinite(item.strength) ? Math.min(Math.max(item.strength, 0), 1) : 0.6;
                const direction = typeof item.direction === "string" ? item.direction : undefined;
                return { type, strength, ...(direction ? { direction } : {}) } as FXConfig;
            })
            .filter((item): item is FXConfig => item !== null);
        return normalized.length > 0 ? normalized : null;
    } catch {
        return null;
    }
}

function parseJsonObject<T>(raw: string | null | undefined): T | null {
    if (!raw) return null;
    try {
        return JSON.parse(raw) as T;
    } catch {
        return null;
    }
}

function parseStringArray(raw: string | null | undefined): string[] {
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
            return parsed.map((item) => String(item).trim()).filter(Boolean);
        }
    } catch {
        // Fall back to loose parsing below.
    }
    return raw
        .split(/[\n,]/)
        .map((item) => item.trim())
        .filter(Boolean);
}

// Use environment variable configuration for max retries
const MAX_RETRIES = getAIConfig().retry.panel_generation_max_retries;

// Helper to load image as base64 from URL
export async function loadImageAsBase64(imageUrl: string): Promise<string | undefined> {
    return loadPublicImageAsBase64(imageUrl);
}

// Used by perception analysis to reduce payload size when configured.
export async function loadImageAsBase64ForPerception(
    imageUrl: string,
    options?: ImageTransformOptions
): Promise<Base64ImageResult | undefined> {
    return loadPublicImageAsBase64WithTransform(imageUrl, options);
}

// Helper function to derive FX configuration from action semantic
export function deriveFXFromSemantic(actionSemantic: { fx_profile: string; intensity: string }): FXConfig[] {
    const fxConfigs: FXConfig[] = [];

    const fxProfileMap: Record<string, FXType> = {
        "impact_heavy": "impact_burst",
        "speed_light": "speed_lines",
        "explosion_large": "explosion",
        "energy_glow": "energy_glow",
    };

    const fxType = fxProfileMap[actionSemantic.fx_profile] || "impact_burst";

    const strengthMap: Record<string, number> = {
        "low": 0.4,
        "medium": 0.7,
        "high": 1.0,
    };
    const strength = strengthMap[actionSemantic.intensity] || 0.7;

    fxConfigs.push({ type: fxType, strength });

    if (actionSemantic.intensity === "high" && fxType !== "speed_lines") {
        fxConfigs.push({
            type: "speed_lines",
            strength: 0.5,
            direction: "forward",
        });
    }

    return fxConfigs;
}

// Check consistency between reference/previous panel and generated image
export async function checkConsistency(
    referenceImageData: string,
    generatedImageData: string,
    previousPanelData: string | undefined,
    panelOrder: number,
    consistencyProfile: ConsistencyProfile,
    panelId: string,
    attempt: number
): Promise<ConsistencyCheckResult> {
    let referenceSimilarityResult: SimilarityResult;
    let continuitySimilarityResult: SimilarityResult | null = null;
    let needsManualReview = false;

    // Check 1: Reference image similarity
    try {
        console.log(`[panels/generate] Calculating reference similarity for panel ${panelId}, attempt ${attempt}`);
        referenceSimilarityResult = await calculateImageSimilarity(referenceImageData, generatedImageData);
        console.log(`[panels/generate] Reference similarity: vision=${referenceSimilarityResult.vision.toFixed(3)}, color=${referenceSimilarityResult.color.toFixed(3)}`);
    } catch (error) {
        console.error(`[panels/generate] Reference similarity calculation failed:`, error);
        referenceSimilarityResult = { vision: 0.0, color: 0.0, combined: 0.0 };
    }

    // Check 2: Continuity with previous panel
    if (previousPanelData && panelOrder > 0) {
        try {
            console.log(`[panels/generate] Calculating continuity similarity for panel ${panelId}, attempt ${attempt}`);
            continuitySimilarityResult = await calculateImageSimilarity(previousPanelData, generatedImageData);
            console.log(`[panels/generate] Continuity similarity: vision=${continuitySimilarityResult.vision.toFixed(3)}, color=${continuitySimilarityResult.color.toFixed(3)}`);
        } catch (error) {
            console.error(`[panels/generate] Continuity similarity calculation failed:`, error);
            continuitySimilarityResult = { vision: 0.0, color: 0.0, combined: 0.0 };
        }
    }

    // Check for quota exceeded
    const referenceVisionQuotaExceeded = referenceSimilarityResult.visionError?.type === "quota_exceeded";
    const continuityVisionQuotaExceeded = continuitySimilarityResult?.visionError?.type === "quota_exceeded";

    // Thresholds
    const characterThreshold = consistencyProfile.character_similarity_threshold;
    const colorThreshold = consistencyProfile.color_similarity_threshold;

    // Evaluate reference check
    let characterPass: boolean;
    let colorPass: boolean;

    if (referenceVisionQuotaExceeded) {
        const relaxedColorThreshold = colorThreshold * 0.7;
        colorPass = referenceSimilarityResult.color >= relaxedColorThreshold;
        characterPass = true;
        needsManualReview = true;
        console.warn(`[panels/generate] Vision API quota exceeded, using color-only fallback`);
    } else {
        characterPass = referenceSimilarityResult.vision >= characterThreshold;
        colorPass = referenceSimilarityResult.color >= colorThreshold;
    }

    // Evaluate continuity check
    let continuityPass = true;
    if (previousPanelData && panelOrder > 0 && continuitySimilarityResult) {
        const continuityVisionThreshold = 0.7;
        const continuityColorThreshold = 0.5;

        if (continuityVisionQuotaExceeded) {
            const relaxedThreshold = continuityColorThreshold * 0.7;
            continuityPass = continuitySimilarityResult.color >= relaxedThreshold;
            needsManualReview = true;
        } else {
            continuityPass =
                continuitySimilarityResult.vision >= continuityVisionThreshold &&
                continuitySimilarityResult.color >= continuityColorThreshold;
        }
    }

    const passed = characterPass && colorPass && continuityPass;

    // Build rejection reason if failed
    let rejectionReason: string | null = null;
    let successInfo: string | null = null;

    if (passed) {
        if (needsManualReview) {
            successInfo = `一致性检测已通过（降级模式：仅颜色检查，建议人工审核） (Color: ${referenceSimilarityResult.color.toFixed(2)})`;
        } else {
            successInfo = `一致性检测已通过 (Vision: ${referenceSimilarityResult.vision.toFixed(2)}, Color: ${referenceSimilarityResult.color.toFixed(2)})`;
        }
    } else {
        rejectionReason = buildRejectionReason(
            characterPass, colorPass, continuityPass,
            referenceSimilarityResult, continuitySimilarityResult,
            characterThreshold, colorThreshold,
            referenceVisionQuotaExceeded, continuityVisionQuotaExceeded
        );
    }

    return {
        passed,
        characterPass,
        colorPass,
        continuityPass,
        rejectionReason,
        needsManualReview,
        successInfo,
        similarityResult: referenceSimilarityResult,
        continuitySimilarityResult,
    };
}

// Build detailed rejection reason message
function buildRejectionReason(
    characterPass: boolean,
    colorPass: boolean,
    continuityPass: boolean,
    similarityResult: SimilarityResult,
    continuitySimilarityResult: SimilarityResult | null,
    characterThreshold: number,
    colorThreshold: number,
    referenceVisionQuotaExceeded: boolean,
    continuityVisionQuotaExceeded: boolean
): string {
    const failures: string[] = [];

    if (referenceVisionQuotaExceeded) {
        failures.push(`Vision API 配额超限，使用降级模式（仅颜色检查）`);
    }
    if (continuityVisionQuotaExceeded) {
        failures.push(`连续性检查 Vision API 配额超限，使用降级模式`);
    }

    if (!characterPass) {
        if (referenceVisionQuotaExceeded) {
            failures.push(`角色一致性检查跳过（Vision API 不可用）`);
        } else {
            failures.push(`角色一致性未达标 (当前: ${similarityResult.vision.toFixed(2)}, 阈值: ${characterThreshold})`);
        }
    }

    if (!colorPass) {
        const effectiveThreshold = referenceVisionQuotaExceeded ? (colorThreshold * 0.7) : colorThreshold;
        failures.push(`色彩风格未达标 (当前: ${similarityResult.color.toFixed(2)}, 阈值: ${effectiveThreshold.toFixed(2)})`);
    }

    if (!continuityPass && continuitySimilarityResult) {
        const continuityFailures: string[] = [];
        const continuityVisionThreshold = 0.7;
        const continuityColorThreshold = 0.5;

        if (continuityVisionQuotaExceeded) {
            continuityFailures.push(`连续性视觉检查跳过（Vision API 不可用）`);
        } else if (continuitySimilarityResult.vision < continuityVisionThreshold) {
            continuityFailures.push(`视觉连续性 (当前: ${continuitySimilarityResult.vision.toFixed(2)}, 阈值: ${continuityVisionThreshold})`);
        }

        const effectiveContinuityColorThreshold = continuityVisionQuotaExceeded
            ? (continuityColorThreshold * 0.7)
            : continuityColorThreshold;
        if (continuitySimilarityResult.color < effectiveContinuityColorThreshold) {
            continuityFailures.push(`色彩连续性 (当前: ${continuitySimilarityResult.color.toFixed(2)}, 阈值: ${effectiveContinuityColorThreshold.toFixed(2)})`);
        }

        if (continuityFailures.length > 0) {
            failures.push(`与前一帧连续性不足: ${continuityFailures.join(", ")}`);
        }
    }

    return failures.join("；");
}

// NOTE: Action Mode FX processing removed - all panels use single imageUrl

// Generate thumbnail from an approved panel image
export async function generateEpisodeThumbnail(
    episodeId: string,
    imageUrl: string
): Promise<string | null> {
    try {
        // Simply generate thumbnail from the provided image
        // The caller is responsible for checking if episode already has a thumbnail
        const imageData = await loadImageAsBase64(imageUrl);
        if (imageData) {
            const thumbnailFilename = `episode_${episodeId}.png`;
            return await generateThumbnail(
                imageData,
                thumbnailFilename,
                "public/images",
                400,
                300
            );
        }
    } catch (error) {
        console.error("Failed to generate episode thumbnail:", error);
    }
    return null;
}

// Helper: Fetch global attempt offset
async function fetchGlobalAttemptOffset(panelId: string): Promise<number> {
    const lastHistory = await prisma.generationHistory.findFirst({
        where: { panelId },
        orderBy: { attemptNumber: "desc" },
        select: { attemptNumber: true }
    });
    return lastHistory?.attemptNumber || 0;
}

// Process a single panel 
export async function processSinglePanel(
    panel: PanelWithScene,
    episodeId: string,
    styleContext: StyleContext,
    consistencyProfile: ConsistencyProfile,
    referenceImageData: string,
    characterDescription: string,
    aspectRatio: string,
    previousPanelData: string | undefined,
    allPanels: Panel[],
    globalNegativePrompt?: string | null,
    skipConsistencyCheck?: boolean,
    allCharacterRefs?: CharacterReferenceInput[] | null,
    highFidelityOptions?: HighFidelityOptions | null,
    imageGenModel?: string,
    sanitizationConfig?: {
        episode?: import("@/types/episode").EpisodeSanitizationConfig | null;
        series?: import("@/types/episode").SeriesSanitizationConfig | null;
    },
    overrides?: {
        prompt?: string;
        referenceImages?: Array<{ data: string; mimeType: string; label: string }>;
    }
): Promise<{ result: PanelGenerationResult; newPreviousPanelData: string | undefined }> {
    console.log(`[panels/generate] Processing panel ${panel.id} (order: ${panel.order})`);

    // Update status to GENERATING
    await prisma.panel.update({
        where: { id: panel.id },
        data: { status: "GENERATING" },
    });

    // Get previous panel for continuity
    const previousPanel = allPanels.find((p: Panel) => p.order === panel.order - 1);
    if (previousPanel?.imageUrl && !previousPanelData) {
        previousPanelData = await loadImageAsBase64(previousPanel.imageUrl);
    }

    // Analyze action semantic for Action Mode
    let actionSemantic = null;
    let resolvedFxConfigs: FXConfig[] | null = parseFxConfig(panel.fxConfig);
    if (shouldAnalyzeAction(styleContext)) {
        actionSemantic = await analyzeActionSemantic(panel.action, styleContext.stylePreset);
        if (actionSemantic) {
            const derivedFxConfigs = !resolvedFxConfigs ? deriveFXFromSemantic(actionSemantic) : null;
            const updateData: Record<string, unknown> = {
                actionSemantic: JSON.stringify(actionSemantic),
            };
            if (!panel.fxConfig && derivedFxConfigs && derivedFxConfigs.length > 0) {
                updateData.fxConfig = JSON.stringify(derivedFxConfigs);
                resolvedFxConfigs = derivedFxConfigs;
            }
            await prisma.panel.update({
                where: { id: panel.id },
                data: updateData,
            });
        }
    }

    // Get scene reference image
    // Priority and responsibility:
    // 1. SceneReferenceImage (if confirmed): Scene-specific composition guide (for scene-specific visual composition)
    // 2. EpisodeLocation.imageUrl: Location consistency reference (preferred for location/environment consistency)
    //
    // Architecture:
    // - EpisodeLocation: Shared location resources across multiple scenes (primary for location consistency)
    // - SceneReferenceImage: Scene-specific visual composition guide (only when scene needs unique composition)
    let sceneReferenceImageData: string | undefined;

    // Try scene reference image first (if confirmed)
    if (panel.scene?.referenceImage?.imageUrl && panel.scene.referenceImage.isConfirmed) {
        const imageData = await loadImageAsBase64(panel.scene.referenceImage.imageUrl);
        if (imageData) {
            sceneReferenceImageData = imageData;
            const sceneName = panel.scene.name || `Scene #${panel.scene.order + 1}`;
            console.log(`[panels/generate] Using specific scene reference image for panel ${panel.id} (scene: "${sceneName}", scene-specific composition)`);
        } else {
            console.warn(`[panels/generate] Scene reference image file not found for panel ${panel.id} (URL: ${panel.scene.referenceImage.imageUrl}) - falling back to episode location image`);
            // Continue to fallback below
        }
    }

    // Fallback to episode location image if scene reference image not available or failed to load
    if (!sceneReferenceImageData && panel.scene?.episodeLocation?.imageUrl) {
        const imageData = await loadImageAsBase64(panel.scene.episodeLocation.imageUrl);
        if (imageData) {
            sceneReferenceImageData = imageData;
            const locationName = panel.scene.episodeLocation.name || panel.scene.episodeLocation.setting || 'location';
            console.log(`[panels/generate] Using linked location image for panel ${panel.id} (Location: "${locationName}")`);
        } else {
            console.warn(`[panels/generate] Location reference image file not found for panel ${panel.id} (URL: ${panel.scene.episodeLocation.imageUrl}) - generation will continue without it`);
        }
    }

    // Log diagnostic information when no scene reference is available
    if (!sceneReferenceImageData) {
        const sceneName = panel.scene?.name || (panel.scene ? `Scene #${panel.scene.order + 1}` : 'unknown');
        if (!panel.scene) {
            console.log(`[panels/generate] Panel ${panel.id} has no scene - no scene reference image available`);
        } else if (!panel.scene.referenceImage && !panel.scene.episodeLocation) {
            console.log(`[panels/generate] No scene reference image for panel ${panel.id} (scene: "${sceneName}") - scene has no SceneReferenceImage and is not linked to an EpisodeLocation`);
        } else if (panel.scene.referenceImage && !panel.scene.referenceImage.isConfirmed) {
            console.log(`[panels/generate] No scene reference image for panel ${panel.id} (scene: "${sceneName}") - SceneReferenceImage exists but is not confirmed`);
        } else if (!panel.scene.episodeLocation) {
            console.log(`[panels/generate] No scene reference image for panel ${panel.id} (scene: "${sceneName}") - scene is not linked to an EpisodeLocation`);
        } else if (!panel.scene.episodeLocation.imageUrl) {
            const locationName = panel.scene.episodeLocation.name || panel.scene.episodeLocation.setting || 'location';
            console.log(`[panels/generate] No scene reference image for panel ${panel.id} (scene: "${sceneName}") - linked location "${locationName}" has no imageUrl`);
        }
    }

    // Build Scene Context
    // Location information now comes from EpisodeLocation only
    const sceneContext: SceneContext | null = panel.scene ? {
        description: panel.scene.description,
        mood: getSceneMood(panel.scene),
        location: getSceneLocationSetting(panel.scene)
    } : null;

    // Build Item Contexts
    const itemContexts: Array<{ name: string; description: string; referenceImage?: string }> = [];

    // Process Series Item
    if (panel.seriesItem) {
        let itemRefImage: string | undefined;
        if (panel.seriesItem.imageUrl) {
            itemRefImage = await loadImageAsBase64(panel.seriesItem.imageUrl);
        }
        itemContexts.push({
            name: panel.seriesItem.name,
            description: panel.seriesItem.description || "",
            referenceImage: itemRefImage
        });
        console.log(`[panels/generate] Using series item context: ${panel.seriesItem.name}`);
    }

    // Process Episode Items (Directly on Panel)
    if (panel.items && panel.items.length > 0) {
        for (const item of panel.items) {
            // Avoid duplicates if same as series item (unlikely but safe)
            if (panel.seriesItem && item.id === panel.seriesItem.id) continue;

            let itemRefImage: string | undefined;
            if (item.imageUrl) {
                itemRefImage = await loadImageAsBase64(item.imageUrl);
            }
            itemContexts.push({
                name: item.name,
                description: item.description || "",
                referenceImage: itemRefImage
            });
            console.log(`[panels/generate] Using panel item context: ${item.name}`);
        }
    }

    if (panel.scene?.items && panel.scene.items.length > 0) {
        for (const item of panel.scene.items) {

            // Avoid duplicates if already in itemContexts via panel.items or seriesItem
            // Simple check by name or logic. Since we don't have IDs easily mapped in itemContexts, 
            // we check if we processed this item ID in panel.items.
            const alreadyIncluded = panel.items?.some(pi => pi.id === item.id) || (panel.seriesItem?.id === item.id);
            if (alreadyIncluded) continue;

            let itemRefImage: string | undefined;
            if (item.imageUrl) {
                itemRefImage = await loadImageAsBase64(item.imageUrl);
            }
            itemContexts.push({
                name: item.name,
                description: item.description || "",
                referenceImage: itemRefImage
            });
            console.log(`[panels/generate] Using scene item context: ${item.name}`);
        }
    }

    const charactersOnScreen = parseStringArray(panel.charactersOnScreen);

    // Parse and normalize CharacterConstraints
    const characterConstraints = parseJsonObject<CharacterConstraints>(panel.characterConstraints);
    if (characterConstraints) {
        if (characterConstraints.includeOnly && !Array.isArray(characterConstraints.includeOnly)) {
            characterConstraints.includeOnly = typeof characterConstraints.includeOnly === 'string' ? [characterConstraints.includeOnly] : [];
        }
        if (characterConstraints.exclude && !Array.isArray(characterConstraints.exclude)) {
            characterConstraints.exclude = typeof characterConstraints.exclude === 'string' ? [characterConstraints.exclude] : [];
        }
    }

    // Parse and normalize PromptConstraints
    const promptConstraints = parseJsonObject<PromptConstraints>(panel.promptConstraints);
    if (promptConstraints) {
        if (promptConstraints.positive && !Array.isArray(promptConstraints.positive)) {
            promptConstraints.positive = typeof promptConstraints.positive === 'string' ? [promptConstraints.positive] : [];
        }
        if (promptConstraints.negative && !Array.isArray(promptConstraints.negative)) {
            promptConstraints.negative = typeof promptConstraints.negative === 'string' ? [promptConstraints.negative] : [];
        }
    }

    let imageUrl: string | null = null;
    let similarityScore = 0;
    let attempts = 0;
    let status = "PENDING";
    let rejectionReason: string | null = null;
    let successInfo: string | null = null;
    let needsManualReview = false;
    let latestImagePrompt: string | null = null;

    // Generate image behavior: Safe Retry setup
    const originalStatus = panel.status;
    const originalImageUrl = panel.imageUrl;
    const hasValidOriginal = originalStatus === "APPROVED" && originalImageUrl && !originalImageUrl.includes("placeholder");

    // Fetch previous maximum attempt number
    const globalAttemptOffset = await fetchGlobalAttemptOffset(panel.id);

    // Retry loop
    while (attempts < MAX_RETRIES && status !== "APPROVED") {
        attempts++;
        const currentGlobalAttempt = globalAttemptOffset + attempts;

        // Exponential backoff
        if (attempts > 1) {
            const delay = Math.min(2000 * Math.pow(2, attempts - 2), 30000);
            console.log(`[panels/generate] Waiting ${delay}ms before retry ${attempts} (Global: ${currentGlobalAttempt})`);
            await new Promise(resolve => setTimeout(resolve, delay));
        }

        try {
            const usePreviousPanel = attempts < 3;

            // Generate image (use start-frame description when available, else video description)
            const startFrameDesc = panel.startFrameDescription ?? panel.action;
            const result = await generatePanelImage(
                startFrameDesc,
                panel.emotion,
                panel.cameraType,
                panel.cameraAngle,
                panel.dialogue,
                characterDescription,
                referenceImageData,
                sceneReferenceImageData,
                previousPanelData,
                actionSemantic,
                styleContext,
                attempts,
                aspectRatio,
                panel.narration,
                globalNegativePrompt,
                promptConstraints,
                characterConstraints,
                charactersOnScreen,
                allCharacterRefs,
                highFidelityOptions,
                imageGenModel,
                sanitizationConfig,
                episodeId,
                sceneContext,
                itemContexts,
                {
                    timeOfDay: panel.timeOfDay,
                    focalLength: panel.focalLength,
                    depthOfField: panel.depthOfField
                },
                overrides
            );
            latestImagePrompt = result.prompt ?? null;
            const fxConfigs = resolvedFxConfigs;
            const finalImageData = fxConfigs && fxConfigs.length > 0
                ? await applyComicFX(result.imageData, fxConfigs)
                : result.imageData;
            // Save image
            const filename = `panel_${panel.id}_${Date.now()}.png`;
            imageUrl = await saveImageToFile(finalImageData, filename);

            // Update to CHECKING
            await prisma.panel.update({
                where: { id: panel.id },
                data: { status: "CHECKING" },
            });

            // Consistency check - skip if skipConsistencyCheck is enabled
            if (skipConsistencyCheck) {
                // Skip consistency check, immediately approve
                console.log(`[panels/generate] Panel ${panel.id}: Skipping consistency check (user opted out)`);

                // Save to artifact history (for "抽卡" backtracking)
                try {
                    const { ImageArtifactService } = await import("@/lib/episode/services/imageArtifactService");
                    // Note: batchId and generationIndex would come from task metadata if available
                    const batchId = undefined; // Could be passed from task metadata if available
                    const generationIndex = undefined;
                    
                    await ImageArtifactService.saveImageArtifact({
                        artifactType: "PANEL_IMAGE",
                        resourceId: panel.id,
                        resourceType: "panel",
                        imageUrl: imageUrl,
                        thumbnailUrl: null, // Panel images typically don't have separate thumbnails
                        imageData: finalImageData ? Buffer.from(finalImageData, "base64") : null,
                        prompt: latestImagePrompt || null,
                        model: imageGenModel || null,
                        metadata: {
                            attempt: attempts + 1,
                            consistencyCheckSkipped: true,
                        },
                        episodeId: episodeId,
                        seriesId: undefined, // Will be loaded if needed
                        batchId: batchId || null,
                        generationIndex: generationIndex || null,
                        setActive: false, // Let user manually select from history
                    });
                } catch (error) {
                    // Log error but don't fail the generation
                    console.error("[processSinglePanel] Failed to save artifact history:", error);
                }

                status = "APPROVED";
                rejectionReason = null;
                successInfo = "✅ 一致性检测已跳过（用户选择）";
            } else {
                // Normal consistency check
                const consistencyResult = await checkConsistency(
                    referenceImageData,
                    finalImageData,
                    previousPanelData,
                    panel.order,
                    consistencyProfile,
                    panel.id,
                    attempts
                );

                similarityScore = consistencyResult.similarityResult.combined;
                needsManualReview = consistencyResult.needsManualReview;

                // Save to artifact history (for "抽卡" backtracking) - only for successful generations
                if (consistencyResult.passed && imageUrl) {
                    try {
                        const { ImageArtifactService } = await import("@/lib/episode/services/imageArtifactService");
                        // Note: batchId and generationIndex would come from task metadata if available
                        const batchId = undefined; // Could be passed from task metadata if available
                        const generationIndex = undefined;
                        
                        await ImageArtifactService.saveImageArtifact({
                            artifactType: "PANEL_IMAGE",
                            resourceId: panel.id,
                            resourceType: "panel",
                            imageUrl: imageUrl,
                            thumbnailUrl: null,
                            imageData: finalImageData ? Buffer.from(finalImageData, "base64") : null,
                            prompt: latestImagePrompt || null,
                            model: imageGenModel || null,
                            metadata: {
                                attempt: attempts + 1,
                                similarityScore: similarityScore || undefined,
                                consistencyCheckPassed: true,
                            },
                            episodeId: episodeId,
                            seriesId: undefined,
                            batchId: batchId || null,
                            generationIndex: generationIndex || null,
                            setActive: false, // Let user manually select from history
                        });
                    } catch (error) {
                        // Log error but don't fail the generation
                        console.error("[processSinglePanel] Failed to save artifact history:", error);
                    }
                }

                if (consistencyResult.passed) {
                    status = "APPROVED";
                    rejectionReason = null;
                    successInfo = consistencyResult.successInfo;
                } else {
                    rejectionReason = consistencyResult.rejectionReason;
                    console.warn(`[panels/generate] Panel ${panel.id}, attempt ${attempts} (Global: ${currentGlobalAttempt}): ${rejectionReason}`);

                    if (consistencyResult.needsManualReview && attempts === MAX_RETRIES) {
                        status = "APPROVED";
                        needsManualReview = true;
                        rejectionReason = `API 配额超限，已通过降级检查，建议人工审核：${rejectionReason}`;
                    }
                }
            }
        } catch (genError) {
            const errorMessage = genError instanceof Error ? genError.message : "Unknown error";
            console.error(`[panels/generate] Panel ${panel.id} generation attempt ${attempts} failed:`, errorMessage);

            // Failed generations are not saved to artifact history
            // Only successful generations are tracked

            // If this was the last attempt and it failed with exception, Record it.
            // Safe retry logic will kick in after the loop if needed.
            if (attempts >= MAX_RETRIES) {
                status = "FAILED";
                await prisma.panel.update({
                    where: { id: panel.id },
                    data: { errorMessage: `生成失败（已重试 ${MAX_RETRIES} 次）: ${errorMessage}` },
                });
            }
        }
    }

    // Final status check & Safe Retry Logic
    if (status === "PENDING") {
        status = "REJECTED";
    }

    // Consolidated Safe Retry: Restore if failed and had valid original
    if ((status === "REJECTED" || status === "FAILED") && hasValidOriginal && originalImageUrl) {
        console.log(`[panels/generate] Final status ${status} but restoring original valid image for panel ${panel.id}`);
        imageUrl = originalImageUrl;
        status = "APPROVED";

        const failureNote = rejectionReason || "生成过程中断";
        successInfo = `新生成尝试未通过 (${failureNote})，已保留原图片`;

        rejectionReason = null;
        needsManualReview = true;
    }

    const finalStatus = status === "APPROVED" ? "APPROVED" : (status === "FAILED" ? "FAILED" : "REJECTED");
    const finalImagePrompt = imageUrl && imageUrl !== originalImageUrl
        ? latestImagePrompt
        : (panel.imagePrompt ?? null);

    // Construct final error message for UI
    let uiErrorMessage: string | null = null;
    if (finalStatus === "APPROVED") {
        uiErrorMessage = successInfo || "一致性检测已通过";
        if (needsManualReview) {
            uiErrorMessage = `✅ ${uiErrorMessage} ⚠️ (Safe Retry)`;
        }
    } else if (finalStatus === "REJECTED") {
        uiErrorMessage = rejectionReason || "未通过一致性检测";
    } else {
        uiErrorMessage = uiErrorMessage || panel.errorMessage || "生成出现未知错误";
    }

    // Update panel with final result
    // Note: imageUrl is kept for backward compatibility, but the actual URL
    // should come from selectedImageGeneration
    await prisma.panel.update({
        where: { id: panel.id },
        data: {
            imageUrl, // Keep for backward compatibility
            status: finalStatus,
            errorMessage: uiErrorMessage,
            imagePrompt: finalImagePrompt,
        },
    });

    // Update previous panel data for next iteration
    let newPreviousPanelData: string | undefined;
    if (imageUrl) {
        newPreviousPanelData = await loadImageAsBase64(imageUrl);
    }

    return {
        result: {
            panelId: panel.id,
            imageUrl,
            attempts,
            similarityScore,
            status: finalStatus,
            errorMessage: uiErrorMessage || undefined,
            imagePrompt: finalImagePrompt,
        },
        newPreviousPanelData,
    };
}

// Update episode status
export { updateEpisodeStatusFromPanels };
