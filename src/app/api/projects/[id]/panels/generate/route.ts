import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { generatePanelImage, saveImageToFile, calculateImageSimilarity, generateThumbnail, type SimilarityResult } from "@/lib/gemini";
import { analyzeActionSemantic } from "@/lib/actionPlanner";
import { applyComicFX, FXConfig, FXType } from "@/lib/comicFxEngine";
import { applyTextOverlay, DialogueConfig, SFXConfig } from "@/lib/textOverlay";
import { getConsistencyProfile } from "@/lib/consistencyProfiles";
import { z } from "zod";
import * as fs from "node:fs";
import * as path from "node:path";
import type { Character, ReferenceImage, Panel } from "@prisma/client";
import { getProjectId, handleApiError, successResponse, notFoundResponse, badRequestResponse } from "@/lib/apiUtils";

const generatePanelSchema = z.object({
    panelId: z.string().optional(),
    generateAll: z.boolean().optional(),
});


// const MAX_RETRIES = 3;
const MAX_RETRIES = 3;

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

        for (let i = 0; i < panelsToGenerate.length; i++) {
            const panel = panelsToGenerate[i];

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
            }

            let imageUrl: string | null = null;
            let cleanImageUrl: string | null = null;
            let comicImageUrl: string | null = null;
            let similarityResult: SimilarityResult | null = null;
            let similarityScore = 0;
            let attempts = 0;
            let status = "PENDING";

            // Retry loop for consistency with progressive strategies
            while (attempts < MAX_RETRIES && status !== "APPROVED") {
                attempts++;

                try {
                    // Progressive retry strategy:
                    // Attempt 1: Standard (previous panel + reference)
                    // Attempt 2: Strengthened prompt (previous panel + reference)
                    // Attempt 3: Maximum prompt + fallback to reference-only
                    const usePreviousPanel = attempts < 3; // Fallback on attempt 3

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

                    // Check similarity with reference (continuity guard) using profile threshold
                    if (referenceImageData) {
                        try {
                            similarityResult = await calculateImageSimilarity(
                                referenceImageData,
                                result.imageData
                            );
                            similarityScore = similarityResult.combined;
                        } catch (similarityError) {
                            console.error(`[panels/generate] Similarity calculation failed for panel ${panel.id}, attempt ${attempts}:`, similarityError);
                            // Fail the check if similarity calculation fails (safer than false positive)
                            similarityResult = {
                                vision: 0.0,
                                color: 0.0,
                                combined: 0.0,
                            };
                            similarityScore = 0.0;
                        }
                    } else {
                        // Default if no reference
                        similarityResult = {
                            vision: 0.85,
                            color: 0.85,
                            combined: 0.85,
                        };
                        similarityScore = 0.85;
                    }

                    // Use profile-aware thresholds
                    const characterThreshold = consistencyProfile.character_similarity_threshold;
                    const colorThreshold = consistencyProfile.color_similarity_threshold;

                    // Hard Fail checks (PRD 7.7)
                    // Use vision score for character check (not combined, which includes color)
                    const characterPass = similarityResult.vision >= characterThreshold;
                    const colorPass = similarityResult.color >= colorThreshold;

                    // Record generation attempt
                    const historyImageUrl = comicMode === "action" ? cleanImageUrl : imageUrl;
                    await prisma.generationHistory.create({
                        data: {
                            panelId: panel.id,
                            attemptNumber: attempts,
                            imageUrl: historyImageUrl,
                            similarityScore: similarityScore,
                            status: characterPass && colorPass ? "SUCCESS" : "RETRY",
                        },
                    });

                    // Both character and color must pass (Hard Fail for color)
                    if (characterPass && colorPass) {
                        status = "APPROVED";
                        console.log(
                            `[panels/generate] Panel ${panel.id} passed consistency check - Vision: ${similarityResult.vision.toFixed(3)} (threshold: ${characterThreshold}), Color: ${similarityResult.color.toFixed(3)} (threshold: ${colorThreshold})`
                        );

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
                        if (!characterPass) failures.push(`character (vision: ${similarityResult.vision.toFixed(3)} < threshold: ${characterThreshold})`);
                        if (!colorPass) failures.push(`color (${similarityResult.color.toFixed(3)} < threshold: ${colorThreshold})`);
                        console.warn(
                            `[panels/generate] Panel ${panel.id}, attempt ${attempts}: Consistency check failed - ${failures.join(", ")}. Combined score: ${similarityScore.toFixed(3)}. Retrying...`
                        );
                    }
                } catch (genError) {
                    console.error(`Panel generation attempt ${attempts} failed:`, genError);

                    const errorMessage = genError instanceof Error ? genError.message : "Unknown error";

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

            // Update panel with generated image
            // For Action Mode: use comicImageUrl if available, otherwise cleanImageUrl
            // For Normal Mode: use imageUrl
            const finalImageUrl = comicMode === "action"
                ? (comicImageUrl || cleanImageUrl)
                : imageUrl;
            await prisma.panel.update({
                where: { id: panel.id },
                data: {
                    imageUrl: finalImageUrl, // Backward compatibility: use comic version for Action Mode, clean for Normal
                    cleanImageUrl: comicMode === "action" ? cleanImageUrl : null,
                    comicImageUrl: comicMode === "action" ? comicImageUrl : null,
                    status: status === "APPROVED" ? "APPROVED" : "REJECTED",
                    previousPanelId: previousPanel?.id,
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

            results.push({
                panelId: panel.id,
                imageUrl: finalImageUrl,
                cleanImageUrl: comicMode === "action" ? cleanImageUrl : undefined,
                comicImageUrl: comicMode === "action" ? comicImageUrl : undefined,
                attempts,
                similarityScore,
                status,
            });
        }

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
