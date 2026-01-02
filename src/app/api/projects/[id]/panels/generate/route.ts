import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { z } from "zod";
import type { Panel, PanelStatus } from "@prisma/client";
import { AsyncTaskType } from "@prisma/client";
import { getProjectId, handleApiError, successResponse, notFoundResponse, badRequestResponse } from "@/lib/apiUtils";
import {
    loadImageAsBase64,
    type CharacterWithRef,
    type PanelWithScene,
} from "@/lib/panelGeneration";
import { emitBatchProgress } from "@/lib/socket";

const generatePanelSchema = z.object({
    panelId: z.string().optional(),
    generateAll: z.boolean().optional(),
    skipConsistencyCheck: z.boolean().optional(),
});

// POST /api/projects/[id]/panels/generate - Generate panel images (Async)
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
        let skipConsistencyCheck: boolean | undefined;

        try {
            const parsed = generatePanelSchema.parse(body);
            panelId = parsed.panelId;
            generateAll = parsed.generateAll;
            skipConsistencyCheck = parsed.skipConsistencyCheck;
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
            return badRequestResponse("未找到主角。请先设置一个主角。");
        }
        if (!mainCharacter.referenceImage) {
            return badRequestResponse("主角参考图未上传。请先上传并确认参考图。");
        }
        if (!mainCharacter.referenceImage.isConfirmed) {
            return badRequestResponse("主角参考图未确认。请先确认参考图再生成分镜。");
        }

        // Load reference image (Fast validation check before creating tasks)
        const referenceImageData = await loadImageAsBase64(mainCharacter.referenceImage.imageUrl);
        if (!referenceImageData) {
            return badRequestResponse("加载主角参考图失败。请检查图片文件是否存在。");
        }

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

        const projectSkipConsistencyCheck = (project as typeof project & { skipConsistencyCheck?: boolean }).skipConsistencyCheck;
        const resolvedSkipConsistencyCheck = skipConsistencyCheck ?? projectSkipConsistencyCheck ?? true;

        // Create tasks for each panel
        const taskResults = [];
        let createdCount = 0;

        console.log(`[panels/generate] Queuing async generation for project ${projectId}: ${panelsToGenerate.length} panel(s)`);

        for (let i = 0; i < panelsToGenerate.length; i++) {
            const panel = panelsToGenerate[i];

            // Emit initial batch progress
            emitBatchProgress({
                projectId,
                current: i,
                total: panelsToGenerate.length,
                type: "image",
                currentPanelOrder: panel.order + 1,
            });

            try {
                // Create AsyncTask
                const task = await prisma.asyncTask.create({
                    data: {
                        projectId,
                        panelId: panel.id,
                        type: AsyncTaskType.PANEL_GENERATION,
                        status: "PENDING",
                        progress: 0,
                        metadata: JSON.stringify({
                            action: panel.action,
                            order: panel.order,
                            skipConsistencyCheck: resolvedSkipConsistencyCheck
                        })
                    }
                });

                taskResults.push({
                    panelId: panel.id,
                    taskId: task.id,
                    status: "PENDING"
                });
                createdCount++;

            } catch (e) {
                console.error(`Failed to create async task for panel ${panel.id}:`, e);
                taskResults.push({
                    panelId: panel.id,
                    status: "FAILED",
                    errorMessage: "创建任务失败"
                });
            }
        }

        return successResponse({
            results: taskResults,
            message: `Queued ${createdCount} panel generation tasks`,
            queued: createdCount
        }, 202);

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
