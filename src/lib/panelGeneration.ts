import prisma from "@/lib/db";
import { generatePanelImage, saveImageToFile, calculateImageSimilarity, generateThumbnail, type SimilarityResult } from "@/lib/gemini";
import { analyzeActionSemantic } from "@/lib/actionPlanner";
import { applyComicFX, FXConfig, FXType } from "@/lib/comicFxEngine";
import { applyTextOverlay, DialogueConfig, SFXConfig } from "@/lib/textOverlay";
import { type ConsistencyProfile } from "@/lib/consistencyProfiles";
import { AI_CONFIG } from "@/lib/geminiConfig";
import * as fs from "node:fs";
import * as path from "node:path";
import type { Character, ReferenceImage, Panel, Scene } from "@prisma/client";
import { updateProjectStatusFromPanels } from "@/lib/panelUtils";

// Types
export type CharacterWithRef = Character & { referenceImage: ReferenceImage | null };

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

export type PanelWithScene = Panel & {
    scene: (Scene & { referenceImage: SceneRefImage | null }) | null;
};

export interface PanelGenerationResult {
    panelId: string;
    imageUrl: string | null;
    cleanImageUrl?: string | null;
    comicImageUrl?: string | null;
    attempts: number;
    similarityScore: number;
    status: string;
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

// Use environment variable configuration for max retries
const MAX_RETRIES = AI_CONFIG.panelGenerationMaxRetries;

// Helper to load image as base64 from URL
export async function loadImageAsBase64(imageUrl: string): Promise<string | undefined> {
    try {
        if (imageUrl.startsWith("/")) {
            const filePath = path.join(process.cwd(), "public", imageUrl);
            if (fs.existsSync(filePath)) {
                const data = fs.readFileSync(filePath);
                return data.toString("base64");
            }
        }
        return undefined;
    } catch {
        return undefined;
    }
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
            failures.push(`角色一致性未达标 (Vision: ${similarityResult.vision.toFixed(2)} < ${characterThreshold})`);
        }
    }

    if (!colorPass) {
        const effectiveThreshold = referenceVisionQuotaExceeded ? (colorThreshold * 0.7) : colorThreshold;
        failures.push(`色彩风格未达标 (Color: ${similarityResult.color.toFixed(2)} < ${effectiveThreshold.toFixed(2)})`);
    }

    if (!continuityPass && continuitySimilarityResult) {
        const continuityFailures: string[] = [];
        const continuityVisionThreshold = 0.7;
        const continuityColorThreshold = 0.5;

        if (continuityVisionQuotaExceeded) {
            continuityFailures.push(`连续性视觉检查跳过（Vision API 不可用）`);
        } else if (continuitySimilarityResult.vision < continuityVisionThreshold) {
            continuityFailures.push(`Vision: ${continuitySimilarityResult.vision.toFixed(2)} < ${continuityVisionThreshold}`);
        }

        const effectiveContinuityColorThreshold = continuityVisionQuotaExceeded
            ? (continuityColorThreshold * 0.7)
            : continuityColorThreshold;
        if (continuitySimilarityResult.color < effectiveContinuityColorThreshold) {
            continuityFailures.push(`Color: ${continuitySimilarityResult.color.toFixed(2)} < ${effectiveContinuityColorThreshold.toFixed(2)}`);
        }

        if (continuityFailures.length > 0) {
            failures.push(`与前一帧连续性不足: ${continuityFailures.join(", ")}`);
        }
    }

    return failures.join("；");
}

// Apply Action Mode FX processing
export async function applyActionModeFX(
    imageData: string,
    panel: Panel,
    actionSemantic: { fx_profile: string; intensity: string } | null
): Promise<{ processedImageData: string; comicImageUrl: string | null }> {
    let processedImageData = imageData;

    // Apply Comic FX
    const fxConfig: FXConfig[] = panel.fxConfig
        ? JSON.parse(panel.fxConfig)
        : (actionSemantic ? deriveFXFromSemantic(actionSemantic) : []);

    if (fxConfig.length > 0) {
        processedImageData = await applyComicFX(processedImageData, fxConfig);

        if (!panel.fxConfig) {
            await prisma.panel.update({
                where: { id: panel.id },
                data: { fxConfig: JSON.stringify(fxConfig) },
            });
        }
    }

    // Apply text overlay
    const dialogueConfig: DialogueConfig | undefined = panel.dialogue ? {
        text: panel.dialogue,
        position: "bottom_center",
        style: "speech_bubble",
    } : undefined;

    const sfxConfig: SFXConfig | undefined = panel.sfxConfig
        ? JSON.parse(panel.sfxConfig)
        : undefined;

    processedImageData = await applyTextOverlay(processedImageData, dialogueConfig, sfxConfig);

    // Save
    const comicFilename = `panel_${panel.id}_comic_${Date.now()}.png`;
    const comicImageUrl = await saveImageToFile(processedImageData, comicFilename);

    return { processedImageData, comicImageUrl };
}

// Generate thumbnail from first approved panel
export async function generateProjectThumbnail(
    projectId: string,
    imageUrl: string
): Promise<string | null> {
    try {
        const approvedCount = await prisma.panel.count({
            where: {
                projectId,
                status: "APPROVED",
                imageUrl: { not: null },
            },
        });

        if (approvedCount === 1) {
            const imageData = await loadImageAsBase64(imageUrl);
            if (imageData) {
                const thumbnailFilename = `project_${projectId}.png`;
                return await generateThumbnail(
                    imageData,
                    thumbnailFilename,
                    "public/images",
                    400,
                    300
                );
            }
        }
    } catch (error) {
        console.error("Failed to generate project thumbnail:", error);
    }
    return null;
}

// Process a single panel 
export async function processSinglePanel(
    panel: PanelWithScene,
    projectId: string,
    comicMode: string,
    consistencyProfile: ConsistencyProfile,
    referenceImageData: string,
    characterDescription: string,
    aspectRatio: string,
    previousPanelData: string | undefined,
    allPanels: Panel[]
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
    if (comicMode === "action") {
        actionSemantic = await analyzeActionSemantic(panel.action, comicMode);
        if (actionSemantic) {
            await prisma.panel.update({
                where: { id: panel.id },
                data: { actionSemantic: JSON.stringify(actionSemantic) },
            });
        }
    }

    // Get scene reference
    let sceneReferenceImageData: string | undefined;
    if (panel.scene?.referenceImage?.imageUrl && panel.scene.referenceImage.isConfirmed) {
        sceneReferenceImageData = await loadImageAsBase64(panel.scene.referenceImage.imageUrl);
    }

    let imageUrl: string | null = null;
    let cleanImageUrl: string | null = null;
    let comicImageUrl: string | null = null;
    let similarityScore = 0;
    let attempts = 0;
    let status = "PENDING";
    let rejectionReason: string | null = null;
    let successInfo: string | null = null;
    let needsManualReview = false;

    // Retry loop
    while (attempts < MAX_RETRIES && status !== "APPROVED") {
        attempts++;

        // Exponential backoff
        if (attempts > 1) {
            const delay = Math.min(2000 * Math.pow(2, attempts - 2), 30000);
            console.log(`[panels/generate] Waiting ${delay}ms before retry ${attempts}`);
            await new Promise(resolve => setTimeout(resolve, delay));
        }

        try {
            const usePreviousPanel = attempts < 3;

            // Generate image
            const result = await generatePanelImage(
                panel.action,
                panel.emotion,
                panel.cameraType,
                panel.cameraAngle,
                panel.dialogue,
                characterDescription,
                referenceImageData,
                sceneReferenceImageData,
                previousPanelData,
                actionSemantic,
                comicMode,
                attempts,
                usePreviousPanel,
                aspectRatio,
                panel.narration // Pass narration for special handling
            );

            // Save image
            if (comicMode === "action") {
                const cleanFilename = `panel_${panel.id}_clean_${Date.now()}.png`;
                cleanImageUrl = await saveImageToFile(result.imageData, cleanFilename);
            } else {
                const filename = `panel_${panel.id}_${Date.now()}.png`;
                imageUrl = await saveImageToFile(result.imageData, filename);
            }

            // Update to CHECKING
            await prisma.panel.update({
                where: { id: panel.id },
                data: { status: "CHECKING" },
            });

            // Consistency check
            const consistencyResult = await checkConsistency(
                referenceImageData,
                result.imageData,
                previousPanelData,
                panel.order,
                consistencyProfile,
                panel.id,
                attempts
            );

            similarityScore = consistencyResult.similarityResult.combined;
            needsManualReview = consistencyResult.needsManualReview;

            // Record in history
            const historyImageUrl = comicMode === "action" ? cleanImageUrl : imageUrl;
            await prisma.generationHistory.create({
                data: {
                    panelId: panel.id,
                    attemptNumber: attempts,
                    imageUrl: historyImageUrl,
                    similarityScore,
                    status: consistencyResult.passed ? "SUCCESS" : "RETRY",
                },
            });

            if (consistencyResult.passed) {
                status = "APPROVED";
                rejectionReason = null;
                successInfo = consistencyResult.successInfo;

                // Apply FX for action mode
                if (comicMode === "action" && cleanImageUrl) {
                    const cleanData = await loadImageAsBase64(cleanImageUrl);
                    if (cleanData) {
                        const fxResult = await applyActionModeFX(cleanData, panel, actionSemantic);
                        comicImageUrl = fxResult.comicImageUrl;
                    }
                }
            } else {
                rejectionReason = consistencyResult.rejectionReason;
                console.warn(`[panels/generate] Panel ${panel.id}, attempt ${attempts}: ${rejectionReason}`);

                // Handle quota exceeded on final attempt
                if (consistencyResult.needsManualReview && attempts === MAX_RETRIES) {
                    status = "APPROVED";
                    needsManualReview = true;
                    rejectionReason = `API 配额超限，已通过降级检查，建议人工审核：${rejectionReason}`;
                }
            }
        } catch (genError) {
            const errorMessage = genError instanceof Error ? genError.message : "Unknown error";
            console.error(`[panels/generate] Panel ${panel.id} generation attempt ${attempts} failed:`, errorMessage);

            await prisma.generationHistory.create({
                data: {
                    panelId: panel.id,
                    attemptNumber: attempts,
                    status: "FAILED",
                    errorMessage,
                },
            });

            if (attempts >= MAX_RETRIES) {
                const placeholderUrl = "/images/placeholder-panel.svg";
                cleanImageUrl = placeholderUrl;
                if (comicMode === "action") {
                    comicImageUrl = placeholderUrl;
                }
                imageUrl = placeholderUrl;
                status = "FAILED";
                similarityScore = 0.0;

                await prisma.panel.update({
                    where: { id: panel.id },
                    data: {
                        errorMessage: `生成失败（已重试 ${MAX_RETRIES} 次）: ${errorMessage}`,
                    },
                });
            }
        }
    }

    // Final status
    if (status === "PENDING") {
        status = "REJECTED";
    }

    const finalImageUrl = comicMode === "action"
        ? (comicImageUrl || cleanImageUrl)
        : imageUrl;

    const finalStatus = status === "APPROVED" ? "APPROVED" : (status === "FAILED" ? "FAILED" : "REJECTED");

    // Update panel
    await prisma.panel.update({
        where: { id: panel.id },
        data: {
            imageUrl: finalImageUrl,
            cleanImageUrl: comicMode === "action" ? cleanImageUrl : null,
            comicImageUrl: comicMode === "action" ? comicImageUrl : null,
            status: finalStatus,
            previousPanelId: previousPanel?.id,
            errorMessage: finalStatus === "APPROVED"
                ? (needsManualReview
                    ? `✅ ${successInfo || "一致性检测已通过"} ⚠️ 建议人工审核（API 配额超限，使用降级检查）`
                    : (successInfo || "一致性检测已通过"))
                : (finalStatus === "REJECTED" ? (rejectionReason || "未通过一致性检测") : panel.errorMessage),
        },
    });

    // Update previous panel data for next iteration
    let newPreviousPanelData: string | undefined;
    const imageForContinuity = comicMode === "action" && cleanImageUrl ? cleanImageUrl : finalImageUrl;
    if (imageForContinuity) {
        newPreviousPanelData = await loadImageAsBase64(imageForContinuity);
    }

    return {
        result: {
            panelId: panel.id,
            imageUrl: finalImageUrl,
            cleanImageUrl: comicMode === "action" ? cleanImageUrl : undefined,
            comicImageUrl: comicMode === "action" ? comicImageUrl : undefined,
            attempts,
            similarityScore,
            status: finalStatus,
        },
        newPreviousPanelData,
    };
}

// Update project status
export { updateProjectStatusFromPanels };
