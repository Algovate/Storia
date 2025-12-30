
import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { getProjectId, handleApiError, successResponse, notFoundResponse, badRequestResponse } from "@/lib/apiUtils";
import { loadImageAsBase64 } from "@/lib/panelGeneration";
import { generateEndFrameImage, saveImageToFile } from "@/lib/gemini";

// POST /api/projects/[id]/panels/[panelId]/end-frame
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: projectId, panelId } = await params;
        const body = await request.json(); // May contain override params in future

        // 1. Get Panel & Project
        const project = await prisma.project.findUnique({
            where: { id: projectId },
            include: {
                characters: { include: { referenceImage: true } },
            }
        });

        if (!project) return notFoundResponse("Project");

        const panel = await prisma.panel.findUnique({
            where: { id: panelId, projectId },
            include: { scene: true }
        });

        if (!panel) return notFoundResponse("Panel");

        if (!panel.imageUrl) {
            return badRequestResponse("Panel must have an image to generate an end frame.");
        }

        // 2. Load Start Frame
        const startFrameData = await loadImageAsBase64(panel.imageUrl);
        if (!startFrameData) {
            return badRequestResponse("Failed to load start frame image.");
        }

        // 3. Prepare Context
        const mainCharacter = project.characters.find(c => c.isMain);
        const characterDescription = mainCharacter
            ? `${mainCharacter.name}: ${mainCharacter.appearance}, ${mainCharacter.clothing}`
            : "Character matching reference";

        // 4. Generate End Frame
        const result = await generateEndFrameImage(
            startFrameData,
            panel.action,
            panel.cameraMotion,
            characterDescription,
            project.comicMode,
            project.imageStyle,
            project.aspectRatio || "16:9"
        );

        // 5. Save Image
        const filename = `end_frame_${panelId}_${Date.now()}.png`;
        const imageUrl = await saveImageToFile(result.imageData, filename);

        // 6. Update Panel
        await prisma.panel.update({
            where: { id: panelId },
            data: { endImageUrl: imageUrl }
        });

        return successResponse({
            imageUrl,
            message: "End frame generated successfully"
        });

    } catch (error) {
        return handleApiError(error, "generate end frame");
    }
}
