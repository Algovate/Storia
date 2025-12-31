import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { generateThumbnail } from "@/lib/gemini";
import { deletePublicFile, loadPublicImageAsBase64 } from "@/lib/imageOperations";
import { z } from "zod";
import {
    getProjectId,
    handleApiError,
    successResponse,
    notFoundResponse,
    badRequestResponse,
    errorResponse,
} from "@/lib/apiUtils";

const setThumbnailFromPanelSchema = z.object({
    panelId: z.string(),
});

async function safeDeleteThumbnailFile(thumbnailUrl: string | null) {
    try {
        await deletePublicFile(thumbnailUrl);
    } catch (error) {
        console.error("Failed to delete thumbnail file:", error);
    }
}

// POST /api/projects/[id]/thumbnail - Upload thumbnail from file
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const projectId = await getProjectId(params);

        const project = await prisma.project.findUnique({
            where: { id: projectId },
        });

        if (!project) {
            return notFoundResponse("Project");
        }

        const formData = await request.formData();
        const file = formData.get("file") as File | null;

        if (!file) {
            return badRequestResponse("No file provided");
        }

        if (!file.type.startsWith("image/")) {
            return badRequestResponse("File must be an image");
        }

        const arrayBuffer = await file.arrayBuffer();
        const base64Data = Buffer.from(arrayBuffer).toString("base64");

        await safeDeleteThumbnailFile(project.thumbnailUrl);

        const thumbnailUrl = await generateThumbnail(
            base64Data,
            `project_${projectId}.png`,
            "public/images",
            400,
            300
        );

        await prisma.project.update({
            where: { id: projectId },
            data: { thumbnailUrl },
        });

        return successResponse({ thumbnailUrl, message: "Thumbnail uploaded successfully" });
    } catch (error) {
        return handleApiError(error, "upload thumbnail");
    }
}

// PATCH /api/projects/[id]/thumbnail - Set thumbnail from panel
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const projectId = await getProjectId(params);
        const body = await request.json();
        const { panelId } = setThumbnailFromPanelSchema.parse(body);

        const project = await prisma.project.findUnique({
            where: { id: projectId },
        });

        if (!project) {
            return notFoundResponse("Project");
        }

        const panel = await prisma.panel.findFirst({
            where: { id: panelId, projectId },
        });

        if (!panel || !panel.imageUrl) {
            return notFoundResponse("Panel or panel image");
        }

        const panelImageData = await loadPublicImageAsBase64(panel.imageUrl);
        if (!panelImageData) {
            return errorResponse("Failed to load panel image", 500);
        }

        await safeDeleteThumbnailFile(project.thumbnailUrl);

        const thumbnailUrl = await generateThumbnail(
            panelImageData,
            `project_${projectId}.png`,
            "public/images",
            400,
            300
        );

        await prisma.project.update({
            where: { id: projectId },
            data: { thumbnailUrl },
        });

        return successResponse({ thumbnailUrl, message: "Thumbnail set from panel successfully" });
    } catch (error) {
        return handleApiError(error, "set thumbnail from panel");
    }
}

// DELETE /api/projects/[id]/thumbnail - Delete thumbnail
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const projectId = await getProjectId(params);

        const project = await prisma.project.findUnique({
            where: { id: projectId },
        });

        if (!project) {
            return notFoundResponse("Project");
        }

        await safeDeleteThumbnailFile(project.thumbnailUrl);

        await prisma.project.update({
            where: { id: projectId },
            data: { thumbnailUrl: null },
        });

        return successResponse({ message: "Thumbnail deleted successfully" });
    } catch (error) {
        return handleApiError(error, "delete thumbnail");
    }
}
