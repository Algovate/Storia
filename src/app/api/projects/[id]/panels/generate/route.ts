import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { getConsistencyProfile } from "@/lib/consistencyProfiles";
import { z } from "zod";
import type { Panel, PanelStatus } from "@prisma/client";
import { getProjectId, handleApiError, successResponse, notFoundResponse, badRequestResponse } from "@/lib/apiUtils";
import {
    loadImageAsBase64,
    processSinglePanel,
    generateProjectThumbnail,
    type CharacterWithRef,
    type PanelWithScene,
    type PanelGenerationResult,
} from "@/lib/panelGeneration";
import { updateProjectStatusFromPanels } from "@/lib/panelUtils";
import { emitPanelUpdate, emitBatchProgress, emitTaskUpdate } from "@/lib/socket";

const generatePanelSchema = z.object({
    panelId: z.string().optional(),
    generateAll: z.boolean().optional(),
});

// POST /api/projects/[id]/panels/generate - Generate panel images
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const projectId = await getProjectId(params);
        const body = await request.json();

        // Validate request body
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
                            include: { referenceImage: true }
                        }
                    }
                },
            },
        });

        if (!project) {
            return notFoundResponse("Project");
        }

        // Validate main character and reference image
        const mainCharacter = (project.characters as CharacterWithRef[]).find((c) => c.isMain);

        if (!mainCharacter) {
            return badRequestResponse("Main character not found. Please set a main character first.");
        }
        if (!mainCharacter.referenceImage) {
            return badRequestResponse("Main character reference image not uploaded. Please upload and confirm a reference image first.");
        }
        if (!mainCharacter.referenceImage.isConfirmed) {
            return badRequestResponse("Main character reference image not confirmed. Please confirm the reference image before generating panels.");
        }

        // Load reference image
        const referenceImageData = await loadImageAsBase64(mainCharacter.referenceImage.imageUrl);
        if (!referenceImageData) {
            return badRequestResponse("Failed to load main character reference image. Please check if the image file exists.");
        }

        // Build enhanced character description with all available attributes
        // This helps generate more contextually appropriate and character-consistent images
        let characterDescription = `${mainCharacter.name}: ${mainCharacter.appearance}. Wearing ${mainCharacter.clothing}. Colors: ${mainCharacter.colors}`;

        // Add profession for contextual visual cues (e.g., warrior might have weapons, mage might have staff)
        if (mainCharacter.profession) {
            characterDescription += `. Profession: ${mainCharacter.profession}`;
        }

        // Add story role for narrative context (e.g., protagonist might have more heroic presence)
        if (mainCharacter.storyRole) {
            characterDescription += `. Story role: ${mainCharacter.storyRole}`;
        }

        // Add personality for expression and body language guidance
        if (mainCharacter.personality) {
            characterDescription += `. Personality: ${mainCharacter.personality}`;
        }

        // Add description if available for additional context
        if (mainCharacter.description) {
            characterDescription += `. ${mainCharacter.description}`;
        }

        // Get config
        const aspectRatio = project.aspectRatio || "16:9";
        const comicMode = project.comicMode || "normal";
        const consistencyProfile = getConsistencyProfile(comicMode);

        // Determine panels to generate
        const allPanels = project.panels as PanelWithScene[];
        const panelsToGenerate = determinePanelsToGenerate(allPanels, panelId, generateAll);

        if (panelsToGenerate.length === 0) {
            return badRequestResponse(buildNoPanelsMessage(project.panels as Panel[], panelId, generateAll));
        }

        // Update project status
        await prisma.project.update({
            where: { id: projectId },
            data: { status: "GENERATING" },
        });

        // Generate each panel
        const results: PanelGenerationResult[] = [];
        let previousPanelData: string | undefined;
        let successCount = 0;
        let failedCount = 0;
        let rejectedCount = 0;

        console.log(`[panels/generate] Starting generation for project ${projectId}: ${panelsToGenerate.length} panel(s)`);

        for (let i = 0; i < panelsToGenerate.length; i++) {
            const panel = panelsToGenerate[i];

            // Emit initial batch progress to update UI indicators immediately
            emitBatchProgress({
                projectId,
                current: i, // 0-indexed for "Processing x of y"
                total: panelsToGenerate.length,
                type: "image",
                currentPanelOrder: panel.order + 1,
            });

            // Create AsyncTask tracking
            let taskId: string | undefined;
            try {
                const task = await prisma.asyncTask.create({
                    data: {
                        projectId,
                        panelId: panel.id,
                        type: "PANEL_GENERATION",
                        status: "RUNNING",
                        progress: 0,
                        metadata: JSON.stringify({
                            action: panel.action,
                            order: panel.order
                        })
                    }
                });
                taskId = task.id;

                // Emit initial task update
                emitTaskUpdate({
                    taskId,
                    projectId,
                    panelId: panel.id,
                    status: "RUNNING",
                    progress: 0
                });
            } catch (e) {
                console.error("Failed to create async task record:", e);
            }

            try {
                const { result, newPreviousPanelData } = await processSinglePanel(
                    panel,
                    projectId,
                    comicMode,
                    consistencyProfile,
                    referenceImageData,
                    characterDescription,
                    aspectRatio,
                    previousPanelData,
                    project.panels as Panel[],
                    project.imageStyle,
                    project.globalNegativePrompt
                );

                results.push(result);
                previousPanelData = newPreviousPanelData;

                // Track counts and update AsyncTask
                if (result.status === "APPROVED") {
                    successCount++;

                    // Update task success
                    if (taskId) {
                        await prisma.asyncTask.update({
                            where: { id: taskId },
                            data: {
                                status: "SUCCEEDED",
                                resultUrl: result.imageUrl,
                                progress: 100
                            }
                        }).catch(console.error);

                        emitTaskUpdate({
                            taskId,
                            projectId,
                            panelId: panel.id,
                            status: "SUCCEEDED",
                            progress: 100,
                            resultUrl: result.imageUrl
                        });
                    }

                    // Emit WebSocket update for approved panel
                    emitPanelUpdate({
                        panelId: panel.id,
                        projectId,
                        status: "APPROVED",
                        imageUrl: result.imageUrl,
                    });

                    // Generate thumbnail for first approved
                    if (result.imageUrl && !project.thumbnailUrl) {
                        const thumbnailUrl = await generateProjectThumbnail(projectId, result.imageUrl);
                        if (thumbnailUrl) {
                            await prisma.project.update({
                                where: { id: projectId },
                                data: { thumbnailUrl },
                            });
                        }
                    }
                } else if (result.status === "FAILED") {
                    failedCount++;

                    // Update task failure
                    if (taskId) {
                        await prisma.asyncTask.update({
                            where: { id: taskId },
                            data: {
                                status: "FAILED",
                                error: result.errorMessage || "Generation failed",
                                progress: 100
                            }
                        }).catch(console.error);

                        emitTaskUpdate({
                            taskId,
                            projectId,
                            panelId: panel.id,
                            status: "FAILED",
                            progress: 100,
                            error: result.errorMessage || "Generation failed"
                        });
                    }

                    emitPanelUpdate({
                        panelId: panel.id,
                        projectId,
                        status: "FAILED",
                        errorMessage: "Generation failed",
                    });
                } else {
                    rejectedCount++;

                    // Update task failure (consistency check)
                    if (taskId) {
                        await prisma.asyncTask.update({
                            where: { id: taskId },
                            data: {
                                status: "FAILED",
                                error: "一致性检查未通过",
                                resultUrl: result.imageUrl, // Still save the image url if needed for debugging
                                progress: 100
                            }
                        }).catch(console.error);

                        emitTaskUpdate({
                            taskId,
                            projectId,
                            panelId: panel.id,
                            status: "FAILED",
                            progress: 100,
                            error: "一致性检查未通过",
                            resultUrl: result.imageUrl
                        });
                    }

                    emitPanelUpdate({
                        panelId: panel.id,
                        projectId,
                        status: result.status,
                    });
                }

                // Emit batch progress
                emitBatchProgress({
                    projectId,
                    current: i + 1,
                    total: panelsToGenerate.length,
                    type: "image",
                    currentPanelOrder: panel.order + 1,
                });
            } catch (panelError) {
                const errorMessage = panelError instanceof Error ? panelError.message : "Unknown error";
                console.error(`[panels/generate] Unexpected error processing panel ${panel.id}:`, panelError);
                failedCount++;

                // Update task failure
                if (taskId) {
                    await prisma.asyncTask.update({
                        where: { id: taskId },
                        data: {
                            status: "FAILED",
                            error: errorMessage,
                            progress: 100
                        }
                    }).catch(console.error);

                    emitTaskUpdate({
                        taskId,
                        projectId,
                        panelId: panel.id,
                        status: "FAILED",
                        progress: 100,
                        error: errorMessage
                    });
                }

                await prisma.panel.update({
                    where: { id: panel.id },
                    data: {
                        status: "FAILED" as PanelStatus,
                        errorMessage: `处理分镜时发生错误: ${errorMessage}`,
                    },
                });

                results.push({
                    panelId: panel.id,
                    imageUrl: null,
                    attempts: 0,
                    similarityScore: 0,
                    status: "FAILED",
                    errorMessage,
                });
            }
        }

        console.log(`[panels/generate] Completed: ${successCount} approved, ${rejectedCount} rejected, ${failedCount} failed`);

        // Update project status
        await updateProjectStatusFromPanels(projectId);

        // Check completion
        const updatedPanels = await prisma.panel.findMany({ where: { projectId } });
        const allDone = updatedPanels.every((p) => p.status === "APPROVED");

        return successResponse({
            results,
            message: `Generated ${results.length} panel(s)`,
            allDone,
        });
    } catch (error) {
        return handleApiError(error, "generate panels");
    }
}

// Helper: Determine which panels to generate
function determinePanelsToGenerate(
    panels: PanelWithScene[],
    panelId?: string,
    generateAll?: boolean
): PanelWithScene[] {
    if (panelId) {
        return panels.filter((p) => p.id === panelId);
    }
    if (generateAll) {
        return panels;
    }
    return panels.filter((p) => p.status === "PENDING").slice(0, 1);
}

// Helper: Build error message for no panels
function buildNoPanelsMessage(
    panels: Panel[],
    panelId?: string,
    generateAll?: boolean
): string {
    const total = panels.length;
    const pending = panels.filter((p) => p.status === "PENDING").length;
    const approved = panels.filter((p) => p.status === "APPROVED").length;

    console.error(`[panels/generate] No panels to generate. Total: ${total}, Pending: ${pending}, Approved: ${approved}`);

    if (panelId) {
        return `Panel ${panelId} not found.`;
    }
    if (generateAll) {
        return `All panels are already approved.`;
    }
    return `No pending panels available.`;
}
