import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { getProjectId, handleApiError, successResponse, notFoundResponse } from "@/lib/apiUtils";
import { loadImageAsBase64 } from "@/lib/panelGeneration";
import { generateEndFrameImage, saveImageToFile } from "@/lib/gemini";

// POST /api/projects/[id]/panels/batch-end-frames
// Generate end frames for all panels that need them (useEndFrame=true and endImageUrl=null)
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
                generated: 0,
                total: 0
            });
        }

        // Get main character for reference
        const mainCharacter = project.characters.find(c => c.isMain);
        const characterDescription = mainCharacter
            ? `${mainCharacter.name}: ${mainCharacter.appearance}, ${mainCharacter.clothing}`
            : "Character matching reference";

        // Process each panel
        const results: { panelId: string; success: boolean; imageUrl?: string; error?: string }[] = [];

        for (const panel of panelsToProcess) {
            try {
                // Load start frame
                const startFrameData = await loadImageAsBase64(panel.imageUrl!);
                if (!startFrameData) {
                    results.push({ panelId: panel.id, success: false, error: "Failed to load start frame" });
                    continue;
                }

                // Generate end frame
                const result = await generateEndFrameImage(
                    startFrameData,
                    panel.action,
                    panel.cameraMotion,
                    characterDescription,
                    project.comicMode,
                    project.imageStyle,
                    project.aspectRatio || "16:9"
                );

                // Save image
                const filename = `end_frame_${panel.id}_${Date.now()}.png`;
                const imageUrl = await saveImageToFile(result.imageData, filename);

                // Update panel
                await prisma.panel.update({
                    where: { id: panel.id },
                    data: { endImageUrl: imageUrl }
                });

                results.push({ panelId: panel.id, success: true, imageUrl });
            } catch (error) {
                const errorMsg = error instanceof Error ? error.message : "Unknown error";
                results.push({ panelId: panel.id, success: false, error: errorMsg });
            }
        }

        const succeeded = results.filter(r => r.success).length;
        const failed = results.filter(r => !r.success).length;

        return successResponse({
            message: `Generated ${succeeded} end frames, ${failed} failed`,
            generated: succeeded,
            failed,
            total: panelsToProcess.length,
            results
        });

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
