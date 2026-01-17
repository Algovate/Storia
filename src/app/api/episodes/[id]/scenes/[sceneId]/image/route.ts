import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { saveImageToFile, generateThumbnail, deletePublicFile } from "@/lib/image/operations";
import {
    getEpisodeId,
    handleApiError,
    successResponse,
    notFoundResponse,
    badRequestResponse,
} from "@/lib/api/utils";

// Helper function to safely delete scene image files
async function safeDeleteSceneImageFiles(
    imageUrl: string | null,
    thumbnailUrl: string | null
) {
    try {
        if (imageUrl) {
            await deletePublicFile(imageUrl);
        }
        if (thumbnailUrl) {
            await deletePublicFile(thumbnailUrl);
        }
    } catch (error) {
        console.error("Failed to delete scene image files:", error);
    }
}

// POST /api/episodes/[id]/scenes/[sceneId]/image - Upload scene image
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; sceneId: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);
        const { sceneId } = await params;

        // Verify episode exists
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }

        // Verify scene exists and belongs to episode (via story)
        const scene = await prisma.scene.findFirst({
            where: { id: sceneId },
            include: {
                story: true,
                referenceImage: true,
            },
        });

        if (!scene) {
            return notFoundResponse("Scene");
        }

        if (scene.story.episodeId !== episodeId) {
            return notFoundResponse("Scene");
        }

        const formData = await request.formData();
        const file = formData.get("file") as File | null;

        if (!file) {
            return badRequestResponse("No file provided");
        }

        if (!file.type.startsWith("image/")) {
            return badRequestResponse("File must be an image");
        }

        // Convert file to base64
        const arrayBuffer = await file.arrayBuffer();
        const base64Data = Buffer.from(arrayBuffer).toString("base64");

        // Delete old images if they exist
        if (scene.referenceImage) {
            await safeDeleteSceneImageFiles(scene.referenceImage.imageUrl, scene.referenceImage.thumbnailUrl);
        }

        // Save main image
        const timestamp = Date.now();
        const filename = `scene_${sceneId}_${timestamp}.png`;
        const imageUrl = await saveImageToFile(base64Data, filename, "public/images");

        // Generate thumbnail
        const thumbnailUrl = await generateThumbnail(
            base64Data,
            filename,
            "public/images",
            400,
            300
        );

        // Upsert reference image
        const result = await prisma.sceneReferenceImage.upsert({
            where: { sceneId: sceneId }, // Scene has one-to-one or unique sceneId relation usually
            create: {
                sceneId: sceneId,
                imageUrl,
                thumbnailUrl,
                isConfirmed: true,
            },
            update: {
                imageUrl,
                thumbnailUrl,
                isConfirmed: true,
            },
        });

        return successResponse({
            imageUrl: result.imageUrl,
            thumbnailUrl: result.thumbnailUrl,
            referenceImage: result,
            message: "Scene image uploaded successfully",
        });
    } catch (error) {
        return handleApiError(error, "upload scene image");
    }
}
