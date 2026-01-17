import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { generateThumbnail } from "@/lib/image/operations";
import { deletePublicFile, loadPublicImageAsBase64 } from "@/lib/image/operations";
import { z } from "zod";
import {
    getEpisodeId,
    handleApiError,
    successResponse,
    notFoundResponse,
    badRequestResponse,
    errorResponse,
} from "@/lib/api/utils";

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

// POST /api/episodes/[id]/thumbnail - Upload thumbnail from file
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);

        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
        });

        if (!episode) {
            return notFoundResponse("Episode");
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

        await safeDeleteThumbnailFile(episode.thumbnailUrl);

        const thumbnailUrl = await generateThumbnail(
            base64Data,
            `episode_${episodeId}.png`,
            "public/images",
            400,
            300
        );

        await prisma.episode.update({
            where: { id: episodeId },
            data: { thumbnailUrl },
        });

        return successResponse({ thumbnailUrl, message: "Thumbnail uploaded successfully" });
    } catch (error) {
        return handleApiError(error, "upload thumbnail");
    }
}

// PATCH /api/episodes/[id]/thumbnail - Set thumbnail from panel
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);
        const body = await request.json();
        const { panelId } = setThumbnailFromPanelSchema.parse(body);

        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }

        const panel = await prisma.panel.findFirst({
            where: { id: panelId, episodeId },
        });

        if (!panel || !panel.imageUrl) {
            return notFoundResponse("Panel or panel image");
        }

        const panelImageData = await loadPublicImageAsBase64(panel.imageUrl);
        if (!panelImageData) {
            return errorResponse("Failed to load panel image", 500);
        }

        await safeDeleteThumbnailFile(episode.thumbnailUrl);

        const thumbnailUrl = await generateThumbnail(
            panelImageData,
            `episode_${episodeId}.png`,
            "public/images",
            400,
            300
        );

        await prisma.episode.update({
            where: { id: episodeId },
            data: { thumbnailUrl },
        });

        return successResponse({ thumbnailUrl, message: "Thumbnail set from panel successfully" });
    } catch (error) {
        return handleApiError(error, "set thumbnail from panel");
    }
}

// DELETE /api/episodes/[id]/thumbnail - Delete thumbnail
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);

        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }

        await safeDeleteThumbnailFile(episode.thumbnailUrl);

        await prisma.episode.update({
            where: { id: episodeId },
            data: { thumbnailUrl: null },
        });

        return successResponse({ message: "Thumbnail deleted successfully" });
    } catch (error) {
        return handleApiError(error, "delete thumbnail");
    }
}
