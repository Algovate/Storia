import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { generatePanelImage, saveImageToFile, calculateImageSimilarity, generateThumbnail, type SimilarityResult } from "@/lib/gemini";
import { analyzeActionSemantic } from "@/lib/actionPlanner";
import { applyComicFX, FXConfig, FXType } from "@/lib/comicFxEngine";
import { applyTextOverlay, DialogueConfig, SFXConfig } from "@/lib/textOverlay";
import { getConsistencyProfile } from "@/lib/consistencyProfiles";
import { AI_CONFIG } from "@/lib/geminiConfig";
import { z } from "zod";
import * as fs from "node:fs";
import * as path from "node:path";
import type { Character, ReferenceImage, Panel } from "@prisma/client";
import { getProjectId, handleApiError, successResponse, notFoundResponse, badRequestResponse } from "@/lib/apiUtils";

const generatePanelSchema = z.object({
    panelId: z.string().optional(),
    generateAll: z.boolean().optional(),
});

// Use environment variable configuration for max retries
const MAX_RETRIES = AI_CONFIG.panelGenerationMaxRetries;

// Helper to load image as base64 from URL
async function loadImageAsBase64(imageUrl: string): Promise<string | undefined> {
    try {
        // Handle local images
        if (imageUrl.startsWith("/")) {
            const filePath = path.join(process.cwd(), "public", imageUrl);
            if (fs.existsSync(filePath)) {
                const data = fs.readFileSync(filePath);
                return data.toString("base64");
            }
        }
        // For remote URLs, we'd need to fetch - skip for now
        return undefined;
    } catch {
        return undefined;
    }
}

// Helper function to derive FX configuration from action semantic
function deriveFXFromSemantic(actionSemantic: { fx_profile: string; intensity: string }): FXConfig[] {
    const fxConfigs: FXConfig[] = [];

    // Map fx_profile to FX types
    const fxProfileMap: Record<string, FXType> = {
        "impact_heavy": "impact_burst",
        "speed_light": "speed_lines",
        "explosion_large": "explosion",
        "energy_glow": "energy_glow",
    };

    const fxType = fxProfileMap[actionSemantic.fx_profile] || "impact_burst";

    // Determine strength based on intensity
    const strengthMap: Record<string, number> = {
        "low": 0.4,
        "medium": 0.7,
        "high": 1.0,
    };
    const strength = strengthMap[actionSemantic.intensity] || 0.7;

    fxConfigs.push({
        type: fxType,
        strength,
    });

    // Add speed lines for high intensity actions
    if (actionSemantic.intensity === "high" && fxType !== "speed_lines") {
        fxConfigs.push({
            type: "speed_lines",
            strength: 0.5,
            direction: "forward",
        });
    }

    return fxConfigs;
}

// POST /api/projects/[id]/panels/generate - Generate panel images
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const projectId = await getProjectId(params);
        const body = await request.json();

        // Validate request body (aspectRatio is now read from project, not from request)
        let panelId: string | undefined;
        let generateAll: boolean | undefined;

        try {
            const parsed = generatePanelSchema.parse(body);
            panelId = parsed.panelId;
            generateAll = parsed.generateAll;
        } catch (validationError) {
            console.error(`[panels/generate] Validation error for project ${projectId}:`, validationError);
            if (validationError instanceof z.ZodError) {
                return badRequestResponse(`Invalid request: ${validationError.errors.map(e => `${e.path.join('.')}: ${e.message}`).join(', ')}`);
            }
            throw validationError;
        }

        // Get project with characters and panels
        const project = await prisma.project.findUnique({
            where: { id: projectId },
            include: {
                characters: {
                    include: { referenceImage: true },
                },
                panels: {
                    orderBy: { order: "asc" },
                    include: {
                        scene: {
                            include: {
                                referenceImage: true
                            }
                        }
                    }
                },
            },
        });

        // Get aspectRatio from project (default to "16:9" if not set)
        const aspectRatio = project?.aspectRatio || "16:9";

        if (!project) {
            return notFoundResponse("Project");
        }

        // Check for confirmed reference images
        type CharacterWithRef = Character & { referenceImage: ReferenceImage | null };


        const mainCharacter = project.characters.find((c: CharacterWithRef) => c.isMain);

        if (!mainCharacter) {
            console.error(`[panels/generate] No main character found for project ${projectId}`);
            return badRequestResponse("Main character not found. Please set a main character first.");
        }

        if (!mainCharacter.referenceImage) {
            console.error(`[panels/generate] Main character ${mainCharacter.id} has no reference image`);
            return badRequestResponse("Main character reference image not uploaded. Please upload and confirm a reference image first.");
        }

        if (!mainCharacter.referenceImage.isConfirmed) {
            console.error(`[panels/generate] Main character reference image ${mainCharacter.referenceImage.id} is not confirmed`);
            return badRequestResponse("Main character reference image not confirmed. Please confirm the reference image before generating panels.");
        }

        // Get reference image data from URL
        const referenceImageData = await loadImageAsBase64(mainCharacter.referenceImage.imageUrl);
        if (!referenceImageData) {
            console.error(`[panels/generate] Failed to load reference image for project ${projectId}, character ${mainCharacter.id}, URL: ${mainCharacter.referenceImage.imageUrl}`);
            return badRequestResponse("Failed to load main character reference image. Please check if the image file exists.");
        }
        console.log(`[panels/generate] Successfully loaded reference image for project ${projectId}, character ${mainCharacter.id}`);

        // Build character description
        const characterDescription = `${mainCharacter.name}: ${mainCharacter.appearance}. Wearing ${mainCharacter.clothing}. Colors: ${mainCharacter.colors}`;

        // Get comic mode and consistency profile
        const comicMode = (project.comicMode as string) || "normal";
        const consistencyProfile = getConsistencyProfile(comicMode);

        // Determine panels to generate
        // When generateAll is true, regenerate ALL panels regardless of status
        // When panelId is provided, generate only that specific panel
        // Otherwise, generate only the first pending panel
        const panelsToGenerate = panelId
            ? project.panels.filter((p: Panel) => p.id === panelId)
            : generateAll

                ? project.panels // Generate all panels when generateAll is true

                : project.panels.filter((p: Panel) => p.status === "PENDING").slice(0, 1);

        if (panelsToGenerate.length === 0) {

            const totalPanels = project.panels.length;

            const pendingPanels = project.panels.filter((p: Panel) => p.status === "PENDING").length;

            const approvedPanels = project.panels.filter((p: Panel) => p.status === "APPROVED").length;
            console.error(`[panels/generate] No panels to generate. Total: ${totalPanels}, Pending: ${pendingPanels}, Approved: ${approvedPanels}, panelId: ${panelId}, generateAll: ${generateAll}`);
            return badRequestResponse(`No panels to generate. ${panelId ? `Panel ${panelId} not found.` : generateAll ? `All panels are already approved.` : `No pending panels available.`}`);
        }

        // Update project status
        await prisma.project.update({
            where: { id: projectId },
            data: { status: "GENERATING" },
        });

        // Generate each panel
        const results = [];
        let previousPanelData: string | undefined;
        let successCount = 0;
        let failedCount = 0;
        let rejectedCount = 0;

        console.log(`[panels/generate] Starting generation for project ${projectId}: ${panelsToGenerate.length} panel(s) to generate (generateAll: ${generateAll}, panelId: ${panelId || 'none'})`);

        for (let i = 0; i < panelsToGenerate.length; i++) {
            const panel = panelsToGenerate[i];
            console.log(`[panels/generate] Processing panel ${i + 1}/${panelsToGenerate.length}: panel ${panel.id} (order: ${panel.order})`);

            try {

            // Update panel status
            await prisma.panel.update({
                where: { id: panel.id },
                data: { status: "GENERATING" },
            });

            // Get previous panel for continuity

            const previousPanel = project.panels.find(
                (p: Panel) => p.order === panel.order - 1
            );
            if (previousPanel?.imageUrl) {
                previousPanelData = await loadImageAsBase64(previousPanel.imageUrl);
                    if (!previousPanelData) {
                        console.warn(`[panels/generate] Failed to load previous panel image for continuity (panel ${panel.id}, previous panel ${previousPanel.id}, URL: ${previousPanel.imageUrl}). Continuing without previous panel context.`);
                    }
            }

            // Analyze action semantic for Action Mode
            let actionSemantic = null;
            if (comicMode === "action") {
                actionSemantic = await analyzeActionSemantic(panel.action, comicMode);
                // Save action semantic to panel
                if (actionSemantic) {
                    await prisma.panel.update({
                        where: { id: panel.id },
                        data: {
                            actionSemantic: JSON.stringify(actionSemantic),
                        },
                    });
                }
            }

            // Get scene reference image if available
            let sceneReferenceImageData: string | undefined;
            if (panel.scene?.referenceImage?.imageUrl && panel.scene.referenceImage.isConfirmed) {
                sceneReferenceImageData = await loadImageAsBase64(panel.scene.referenceImage.imageUrl);
                    if (!sceneReferenceImageData) {
                        console.warn(`[panels/generate] Failed to load scene reference image for panel ${panel.id} (scene ${panel.scene.id}, URL: ${panel.scene.referenceImage.imageUrl}). Continuing without scene reference.`);
                    }
            }

            let imageUrl: string | null = null;
            let cleanImageUrl: string | null = null;
            let comicImageUrl: string | null = null;
            let similarityResult: SimilarityResult | null = null;
            let similarityScore = 0;
            let attempts = 0;
            let status = "PENDING";
                let rejectionReason: string | null = null;
                // Variable to store success info for UI display
                let successInfo: string | null = null;
                // Flag to mark if manual review is needed (e.g., due to API quota exceeded)
                let needsManualReview = false;

            // Retry loop for consistency with progressive strategies
            while (attempts < MAX_RETRIES && status !== "APPROVED") {
                attempts++;

                    // Exponential backoff for quota exceeded errors
                    if (attempts > 1) {
                        const baseDelay = 2000; // 2 seconds base delay
                        const exponentialDelay = baseDelay * Math.pow(2, attempts - 2); // 2s, 4s, 8s...
                        const maxDelay = 30000; // Max 30 seconds
                        const delay = Math.min(exponentialDelay, maxDelay);
                        console.log(`[panels/generate] Waiting ${delay}ms before retry attempt ${attempts} for panel ${panel.id}`);
                        await new Promise(resolve => setTimeout(resolve, delay));
                    }

                try {
                    // Progressive retry strategy:
                    // Attempt 1: Standard (previous panel + reference)
                    // Attempt 2: Strengthened prompt (previous panel + reference)
                    // Attempt 3: Maximum prompt + fallback to reference-only
                    const usePreviousPanel = attempts < 3; // Fallback on attempt 3

                        console.log(`[panels/generate] Generating panel ${panel.id}, attempt ${attempts}/${MAX_RETRIES}, using previous panel: ${usePreviousPanel ? 'yes' : 'no'}`);

                    // Generate image with retry strategy
                    const result = await generatePanelImage(
                        panel.action,
                        panel.emotion,
                        panel.cameraType,
                        panel.dialogue,
                        characterDescription,
                        referenceImageData,
                        sceneReferenceImageData,
                        previousPanelData,
                        actionSemantic,
                        comicMode,
                        attempts, // Pass attempt number for prompt strengthening
                        usePreviousPanel, // Control whether to use previous panel
                        aspectRatio // Pass aspect ratio
                    );

                        console.log(`[panels/generate] Successfully generated image for panel ${panel.id}, attempt ${attempts}`);

                    // Save image
                    if (comicMode === "action") {
                        // For Action Mode, save as clean image (will add FX/text later)
                        const cleanFilename = `panel_${panel.id}_clean_${Date.now()}.png`;
                        cleanImageUrl = await saveImageToFile(result.imageData, cleanFilename);
                    } else {
                        // For Normal Mode, save directly to imageUrl (backward compatibility)
                        const filename = `panel_${panel.id}_${Date.now()}.png`;
                        imageUrl = await saveImageToFile(result.imageData, filename);
                    }

                    // Update panel status to CHECKING before similarity calculation
                    await prisma.panel.update({
                        where: { id: panel.id },
                        data: { status: "CHECKING" },
                    });

                        // Dual consistency check:
                        // 1. Reference image check (character identity consistency)
                        // 2. Previous panel check (continuity consistency) - if previous panel exists
                        let referenceSimilarityResult: SimilarityResult | null = null;
                        let continuitySimilarityResult: SimilarityResult | null = null;

                        // Check 1: Similarity with reference image (character identity)
                    if (referenceImageData) {
                        try {
                                console.log(`[panels/generate] Calculating reference similarity for panel ${panel.id}, attempt ${attempts}`);
                                referenceSimilarityResult = await calculateImageSimilarity(
                                referenceImageData,
                                result.imageData
                            );
                                console.log(`[panels/generate] Reference similarity scores for panel ${panel.id}, attempt ${attempts}: vision=${referenceSimilarityResult.vision.toFixed(3)}, color=${referenceSimilarityResult.color.toFixed(3)}, combined=${referenceSimilarityResult.combined.toFixed(3)}`);
                        } catch (similarityError) {
                                console.error(`[panels/generate] Reference similarity calculation failed for panel ${panel.id}, attempt ${attempts}:`, similarityError);
                            // Fail the check if similarity calculation fails (safer than false positive)
                                referenceSimilarityResult = {
                                vision: 0.0,
                                color: 0.0,
                                combined: 0.0,
                            };
                        }
                    } else {
                            // Default if no reference (should not happen after our check, but keep for safety)
                            console.warn(`[panels/generate] No reference image data available for panel ${panel.id}, using default similarity score`);
                            referenceSimilarityResult = {
                            vision: 0.85,
                            color: 0.85,
                            combined: 0.85,
                        };
                        }

                        // Check 2: Continuity with previous panel (if exists)
                        // Calculate similarity first, then apply checks with fallback strategy below
                        if (previousPanelData && panel.order > 0) {
                            try {
                                console.log(`[panels/generate] Calculating continuity similarity for panel ${panel.id}, attempt ${attempts}`);
                                continuitySimilarityResult = await calculateImageSimilarity(
                                    previousPanelData,
                                    result.imageData
                                );
                                console.log(`[panels/generate] Continuity similarity scores for panel ${panel.id}, attempt ${attempts}: vision=${continuitySimilarityResult.vision.toFixed(3)}, color=${continuitySimilarityResult.color.toFixed(3)}, combined=${continuitySimilarityResult.combined.toFixed(3)}`);
                            } catch (continuityError) {
                                console.error(`[panels/generate] Continuity similarity calculation failed for panel ${panel.id}, attempt ${attempts}:`, continuityError);
                                // Fail continuity check if calculation fails
                                continuitySimilarityResult = {
                                    vision: 0.0,
                                    color: 0.0,
                                    combined: 0.0,
                                };
                            }
                        } else {
                            // No previous panel - skip continuity check (first panel)
                            console.log(`[panels/generate] Panel ${panel.id} is the first panel (order: ${panel.order}), skipping continuity check`);
                        }

                        // Use reference similarity result as primary similarity result
                        similarityResult = referenceSimilarityResult;
                        similarityScore = referenceSimilarityResult.combined;

                        // Check for quota exceeded errors (for fallback strategy)
                        const referenceVisionQuotaExceeded = referenceSimilarityResult.visionError?.type === "quota_exceeded";
                        const continuityVisionQuotaExceeded = continuitySimilarityResult?.visionError?.type === "quota_exceeded";
                        const hasQuotaExceeded = referenceVisionQuotaExceeded || continuityVisionQuotaExceeded;

                        // Use profile-aware thresholds for reference check
                    const characterThreshold = consistencyProfile.character_similarity_threshold;
                    const colorThreshold = consistencyProfile.color_similarity_threshold;

                        // Fallback strategy: If Vision API quota exceeded, rely only on Color check with relaxed threshold
                        let characterPass: boolean;
                        let colorPass: boolean;

                        if (referenceVisionQuotaExceeded) {
                            // Fallback: Use color-only check with relaxed threshold (70% of original)
                            const relaxedColorThreshold = colorThreshold * 0.7;
                            colorPass = similarityResult.color >= relaxedColorThreshold;
                            characterPass = true; // Skip character check when Vision unavailable
                            needsManualReview = true;
                            console.warn(`[panels/generate] Panel ${panel.id}, attempt ${attempts}: Vision API quota exceeded, using color-only fallback (threshold: ${relaxedColorThreshold.toFixed(2)})`);
                        } else {
                            // Normal checks
                            characterPass = similarityResult.vision >= characterThreshold;
                            colorPass = similarityResult.color >= colorThreshold;
                        }

                        // Continuity check with fallback
                        let continuityPass = true; // Default to pass if no previous panel
                        if (previousPanelData && panel.order > 0 && continuitySimilarityResult) {
                            const continuityVisionThreshold = 0.7;
                            const continuityColorThreshold = 0.5;
                            
                            if (continuityVisionQuotaExceeded) {
                                // Fallback: Use color-only check with relaxed threshold
                                const relaxedContinuityColorThreshold = continuityColorThreshold * 0.7;
                                const continuityColorPass = continuitySimilarityResult.color >= relaxedContinuityColorThreshold;
                                continuityPass = continuityColorPass;
                                needsManualReview = true;
                                console.warn(`[panels/generate] Panel ${panel.id}, attempt ${attempts}: Continuity Vision API quota exceeded, using color-only fallback`);
                            } else {
                                // Normal continuity checks
                                const continuityVisionPass = continuitySimilarityResult.vision >= continuityVisionThreshold;
                                const continuityColorPass = continuitySimilarityResult.color >= continuityColorThreshold;
                                continuityPass = continuityVisionPass && continuityColorPass;
                            }
                        }

                        // Both reference check AND continuity check must pass
                        const allChecksPass = characterPass && colorPass && continuityPass;

                    // Record generation attempt
                    const historyImageUrl = comicMode === "action" ? cleanImageUrl : imageUrl;
                    await prisma.generationHistory.create({
                        data: {
                            panelId: panel.id,
                            attemptNumber: attempts,
                            imageUrl: historyImageUrl,
                            similarityScore: similarityScore,
                                status: allChecksPass ? "SUCCESS" : "RETRY",
                        },
                    });

                        // All checks must pass: reference check (character + color) AND continuity check
                        if (allChecksPass) {
                        status = "APPROVED";
                            rejectionReason = null; // Clear rejection reason if approved
                            
                            // Add manual review notice if fallback strategy was used
                            if (needsManualReview) {
                                successInfo = `一致性检测已通过（降级模式：仅颜色检查，建议人工审核） (Color: ${similarityResult.color.toFixed(2)})`;
                                console.log(
                                    `[panels/generate] Panel ${panel.id} passed consistency check with fallback strategy (color-only) - Color: ${similarityResult.color.toFixed(3)} (threshold: ${colorThreshold * 0.7}), marked for manual review`
                                );
                            } else {
                                successInfo = `一致性检测已通过 (Vision: ${similarityResult.vision.toFixed(2)}, Color: ${similarityResult.color.toFixed(2)})`;
                        console.log(
                            `[panels/generate] Panel ${panel.id} passed consistency check - Vision: ${similarityResult.vision.toFixed(3)} (threshold: ${characterThreshold}), Color: ${similarityResult.color.toFixed(3)} (threshold: ${colorThreshold})`
                        );
                            }

                        // Apply post-processing for Action Mode
                        if (comicMode === "action") {
                            let processedImageData = result.imageData;

                            // 1. Apply Comic FX if configured
                            const fxConfig: FXConfig[] = panel.fxConfig
                                ? JSON.parse(panel.fxConfig)
                                : (actionSemantic ? deriveFXFromSemantic(actionSemantic) : []);

                            if (fxConfig.length > 0) {
                                processedImageData = await applyComicFX(processedImageData, fxConfig);

                                // Save FX config if not already saved
                                if (!panel.fxConfig) {
                                    await prisma.panel.update({
                                        where: { id: panel.id },
                                        data: { fxConfig: JSON.stringify(fxConfig) },
                                    });
                                }
                            }

                            // 2. Apply dialogue bubble and SFX
                            const dialogueConfig: DialogueConfig | undefined = panel.dialogue ? {
                                text: panel.dialogue,
                                position: "bottom_center",
                                style: "speech_bubble",
                            } : undefined;

                            const sfxConfig: SFXConfig | undefined = panel.sfxConfig
                                ? JSON.parse(panel.sfxConfig)
                                : undefined;

                            processedImageData = await applyTextOverlay(
                                processedImageData,
                                dialogueConfig,
                                sfxConfig
                            );

                            // 3. Save final comic version
                            const comicFilename = `panel_${panel.id}_comic_${Date.now()}.png`;
                            comicImageUrl = await saveImageToFile(processedImageData, comicFilename);
                        }
                    } else {
                        const failures = [];
                            
                            // Add quota exceeded warnings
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
                                const continuityFailures = [];
                                const continuityVisionThreshold = 0.7;
                                const continuityColorThreshold = 0.5;
                                
                                if (continuityVisionQuotaExceeded) {
                                    continuityFailures.push(`连续性视觉检查跳过（Vision API 不可用）`);
                                } else if (continuitySimilarityResult.vision < continuityVisionThreshold) {
                                    continuityFailures.push(`连续性视觉检查未通过 (Vision: ${continuitySimilarityResult.vision.toFixed(2)} < ${continuityVisionThreshold})`);
                                }
                                
                                const effectiveContinuityColorThreshold = continuityVisionQuotaExceeded ? (continuityColorThreshold * 0.7) : continuityColorThreshold;
                                if (continuitySimilarityResult.color < effectiveContinuityColorThreshold) {
                                    continuityFailures.push(`连续性颜色检查未通过 (Color: ${continuitySimilarityResult.color.toFixed(2)} < ${effectiveContinuityColorThreshold.toFixed(2)})`);
                                }
                                
                                if (continuityFailures.length > 0) {
                                    failures.push(`与前一帧连续性不足: ${continuityFailures.join(", ")}`);
                                }
                            }
                            rejectionReason = failures.join("；");

                            // If quota exceeded but checks still failed, mark for manual review instead of rejecting
                            if (hasQuotaExceeded && attempts === MAX_RETRIES) {
                                status = "APPROVED"; // Approve but mark for manual review
                                needsManualReview = true;
                                rejectionReason = `API 配额超限，已通过降级检查，建议人工审核：${rejectionReason}`;
                                console.warn(
                                    `[panels/generate] Panel ${panel.id}: All retries exhausted with quota exceeded, approving with manual review flag. Reason: ${rejectionReason}`
                                );
                            } else {
                        console.warn(
                                    `[panels/generate] Panel ${panel.id}, attempt ${attempts}: Consistency check failed - ${rejectionReason}. Reference combined score: ${similarityScore.toFixed(3)}. Retrying...`
                        );
                            }

                            // #region agent log
                            fetch('http://127.0.0.1:7253/ingest/07f30325-8649-4468-a99b-593b7b570318', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ location: 'route.ts:417', message: 'Similarity check failed', data: { panelId: panel.id, attempt: attempts, visionScore: similarityResult.vision, colorScore: similarityResult.color, characterThreshold, colorThreshold, characterPass, colorPass, continuityPass, continuitySimilarityResult, comicMode }, timestamp: Date.now(), sessionId: 'debug-session', runId: 'run1', hypothesisId: 'A' }) }).catch(() => { });
                            // #endregion
                    }
                } catch (genError) {
                    const errorMessage = genError instanceof Error ? genError.message : "Unknown error";
                        const errorStack = genError instanceof Error ? genError.stack : undefined;
                        console.error(`[panels/generate] Panel ${panel.id} generation attempt ${attempts}/${MAX_RETRIES} failed:`, {
                            error: errorMessage,
                            stack: errorStack,
                            panelId: panel.id,
                            attempt: attempts,
                            action: panel.action,
                        });

                    // Record failed attempt
                    await prisma.generationHistory.create({
                        data: {
                            panelId: panel.id,
                            attemptNumber: attempts,
                            status: "FAILED",
                            errorMessage: errorMessage,
                        },
                    });

                    // Use local placeholder on final failure
                    if (attempts >= MAX_RETRIES) {
                            console.error(`[panels/generate] Panel ${panel.id} failed after ${MAX_RETRIES} attempts. Final error: ${errorMessage}`);
                        const placeholderUrl = "/images/placeholder-panel.svg";
                        cleanImageUrl = placeholderUrl;
                        if (comicMode === "action") {
                            comicImageUrl = placeholderUrl;
                        }
                        imageUrl = placeholderUrl;
                        status = "FAILED"; // Set to FAILED status instead of APPROVED
                        similarityScore = 0.0; // No similarity score for failed generation
                        
                        // Store error message in panel
                        await prisma.panel.update({
                            where: { id: panel.id },
                            data: {
                                errorMessage: `生成失败（已重试 ${MAX_RETRIES} 次）: ${errorMessage}`,
                            },
                        });
                    }
                }
            }

                // If status is still PENDING after all retries, it means all similarity checks failed
                if (status === "PENDING") {
                    status = "REJECTED";
                    // #region agent log
                    fetch('http://127.0.0.1:7253/ingest/07f30325-8649-4468-a99b-593b7b570318', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ location: 'route.ts:474', message: 'Status updated from PENDING to REJECTED', data: { panelId: panel.id, order: panel.order, attempts, rejectionReason }, timestamp: Date.now(), sessionId: 'debug-session', runId: 'post-fix', hypothesisId: 'A' }) }).catch(() => { });
                    // #endregion
            }

            // Update panel with generated image
            // For Action Mode: use comicImageUrl if available, otherwise cleanImageUrl
            // For Normal Mode: use imageUrl
            const finalImageUrl = comicMode === "action"
                ? (comicImageUrl || cleanImageUrl)
                : imageUrl;

                // Determine final status
                const finalStatus = status === "APPROVED" ? "APPROVED" : (status === "FAILED" ? "FAILED" : "REJECTED");

            await prisma.panel.update({
                where: { id: panel.id },
                data: {
                    imageUrl: finalImageUrl, // Backward compatibility: use comic version for Action Mode, clean for Normal
                    cleanImageUrl: comicMode === "action" ? cleanImageUrl : null,
                    comicImageUrl: comicMode === "action" ? comicImageUrl : null,
                        // Preserve FAILED status - only set REJECTED for similarity check failures, not generation failures
                        status: finalStatus,
                    previousPanelId: previousPanel?.id,
                        // Update error message:
                        // 1. If APPROVED: Set success info (repurposing errorMessage for info display)
                        // 2. If REJECTED: Show specific consistency failures
                        // 3. If FAILED: Keep the generation error message
                        errorMessage: finalStatus === "APPROVED"
                            ? (needsManualReview 
                                ? `✅ ${successInfo || "一致性检测已通过"} ⚠️ 建议人工审核（API 配额超限，使用降级检查）`
                                : (successInfo || "一致性检测已通过"))
                            : (finalStatus === "REJECTED" ? (rejectionReason || "未通过一致性检测") : (panel.errorMessage)), // Keep existing error for FAILED
                },
            });

            // Auto-generate project thumbnail from first approved panel
            if (status === "APPROVED" && finalImageUrl && !project.thumbnailUrl) {
                try {
                    // Check if this is the first approved panel
                    const approvedPanelsCount = await prisma.panel.count({
                        where: {
                            projectId,
                            status: "APPROVED",
                            imageUrl: { not: null },
                        },
                    });

                    // Only generate thumbnail for the first approved panel
                    if (approvedPanelsCount === 1) {
                        const panelImageData = await loadImageAsBase64(finalImageUrl);
                        if (panelImageData) {
                            const thumbnailFilename = `project_${projectId}.png`;
                            const thumbnailUrl = await generateThumbnail(
                                panelImageData,
                                thumbnailFilename,
                                "public/images",
                                400,
                                300
                            );

                            // Update project with thumbnail
                            await prisma.project.update({
                                where: { id: projectId },
                                data: { thumbnailUrl },
                            });
                        }
                    }
                } catch (thumbnailError) {
                    // Don't fail panel generation if thumbnail generation fails
                    console.error("Failed to generate project thumbnail:", thumbnailError);
                }
            }

            // Update previous panel data for next iteration (use clean version for continuity)
            const imageForContinuity = comicMode === "action" && cleanImageUrl ? cleanImageUrl : finalImageUrl;
            if (imageForContinuity) {
                previousPanelData = await loadImageAsBase64(imageForContinuity);
            }

                // Track status counts
                if (status === "APPROVED") {
                    successCount++;
                } else if (status === "FAILED") {
                    failedCount++;
                } else {
                    rejectedCount++;
                }

                // #region agent log
                fetch('http://127.0.0.1:7253/ingest/07f30325-8649-4468-a99b-593b7b570318', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ location: 'route.ts:535', message: 'Panel final status', data: { panelId: panel.id, order: panel.order, status, attempts, similarityScore, characterThreshold: consistencyProfile.character_similarity_threshold, colorThreshold: consistencyProfile.color_similarity_threshold, lastSimilarityResult: similarityResult }, timestamp: Date.now(), sessionId: 'debug-session', runId: 'run1', hypothesisId: 'A' }) }).catch(() => { });
                // #endregion

            results.push({
                panelId: panel.id,
                imageUrl: finalImageUrl,
                cleanImageUrl: comicMode === "action" ? cleanImageUrl : undefined,
                comicImageUrl: comicMode === "action" ? comicImageUrl : undefined,
                attempts,
                similarityScore,
                status,
            });
            } catch (panelError) {
                // Catch any unexpected errors during panel processing to prevent stopping the batch
                const errorMessage = panelError instanceof Error ? panelError.message : "Unknown error";
                console.error(`[panels/generate] Unexpected error processing panel ${panel.id}:`, panelError);
                failedCount++;

                // Update panel to FAILED status
                await prisma.panel.update({
                    where: { id: panel.id },
                    data: {
                        status: "FAILED",
                        errorMessage: `处理分镜时发生错误: ${errorMessage}`,
                    },
                });

                results.push({
                    panelId: panel.id,
                    imageUrl: null,
                    attempts: 0,
                    similarityScore: 0,
                    status: "FAILED",
                });
            }
        }

        console.log(`[panels/generate] Generation completed for project ${projectId}: ${successCount} approved, ${rejectedCount} rejected, ${failedCount} failed out of ${panelsToGenerate.length} total`);

        // #region agent log
        fetch('http://127.0.0.1:7253/ingest/07f30325-8649-4468-a99b-593b7b570318', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ location: 'route.ts:570', message: 'Final generation summary', data: { projectId, comicMode, totalPanels: panelsToGenerate.length, successCount, rejectedCount, failedCount, characterThreshold: consistencyProfile.character_similarity_threshold, colorThreshold: consistencyProfile.color_similarity_threshold, allRejected: rejectedCount === panelsToGenerate.length }, timestamp: Date.now(), sessionId: 'debug-session', runId: 'run1', hypothesisId: 'A' }) }).catch(() => { });
        // #endregion

        // Check if all panels are done
        const updatedPanels = await prisma.panel.findMany({
            where: { projectId },
        });

        const allDone = updatedPanels.every((p: Panel) => p.status === "APPROVED");
        if (allDone) {
            await prisma.project.update({
                where: { id: projectId },
                data: { status: "DONE" },
            });
        } else {
            await prisma.project.update({
                where: { id: projectId },
                data: { status: "VERIFYING" },
            });
        }

        return successResponse({
            results,
            message: `Generated ${results.length} panel(s)`,
            allDone,
        });
    } catch (error) {
        return handleApiError(error, "generate panels");
    }
}
