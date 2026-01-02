import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { getProjectId, handleApiError, successResponse, notFoundResponse } from "@/lib/apiUtils";
import { AsyncTaskType } from "@prisma/client";

// POST /api/projects/[id]/panels/batch-end-frames
// Create async tasks to generate end frames for all panels that need them
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const projectId = await getProjectId(params);

        // Get project with panels that need end frames
        const project = await prisma.project.findUnique({
            where: { id: projectId },
            include: {
                characters: { include: { referenceImage: true } },
                panels: {
                    where: {
                        useEndFrame: true,
                        endImageUrl: null,
                        imageUrl: { not: null } // Must have a start frame
                    },
                    include: { scene: true },
                    orderBy: { order: "asc" }
                }
            }
        });

        if (!project) {
            return notFoundResponse("Project");
        }

        const panelsToProcess = project.panels;
        if (panelsToProcess.length === 0) {
            return successResponse({
                message: "No panels need end frame generation",
                taskIds: [],
                total: 0
            });
        }

        // Get main character for reference
        const mainCharacter = project.characters.find(c => c.isMain);
        const characterDescription = mainCharacter
            ? `${mainCharacter.name}: ${mainCharacter.appearance}, ${mainCharacter.clothing}`
            : "Character matching reference";

        // Create async tasks for each panel
        const taskIds: string[] = [];

        for (const panel of panelsToProcess) {
            const task = await prisma.asyncTask.create({
                data: {
                    projectId,
                    panelId: panel.id,
                    type: AsyncTaskType.IMAGE_GENERATION,
                    status: "PENDING",
                    metadata: JSON.stringify({
                        subType: "END_FRAME",
                        panelId: panel.id,
                        startFrameUrl: panel.imageUrl,
                        action: panel.action,
                        cameraMotion: panel.cameraMotion,
                        characterDescription,
                        comicMode: project.comicMode,
                        imageStyle: project.imageStyle,
                        aspectRatio: project.aspectRatio || "16:9",
                        imageGenModel: (project as { imageGenModel?: string }).imageGenModel,
                    }),
                },
            });
            taskIds.push(task.id);
        }

        return successResponse({
            message: `Created ${taskIds.length} end frame generation tasks`,
            taskIds,
            total: panelsToProcess.length
        }, 202);

    } catch (error) {
        return handleApiError(error, "batch generate end frames");
    }
}

// GET /api/projects/[id]/panels/batch-end-frames
// Get count of panels that need end frames
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const projectId = await getProjectId(params);

        const count = await prisma.panel.count({
            where: {
                projectId,
                useEndFrame: true,
                endImageUrl: null,
                imageUrl: { not: null }
            }
        });

        const totalWithRecommendation = await prisma.panel.count({
            where: {
                projectId,
                useEndFrame: true
            }
        });

        const alreadyGenerated = totalWithRecommendation - count;

        return successResponse({
            needsGeneration: count,
            alreadyGenerated,
            totalRecommended: totalWithRecommendation
        });

    } catch (error) {
        return handleApiError(error, "get batch end frame status");
    }
}
