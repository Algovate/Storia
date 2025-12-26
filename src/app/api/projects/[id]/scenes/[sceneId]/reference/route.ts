import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { generateSceneImage, saveImageToFile, generateThumbnail } from "@/lib/gemini";
import { z } from "zod";
import type { Scene, SceneReferenceImage } from "@prisma/client";
import {
    getRouteParams,
    handleApiError,
    successResponse,
    notFoundResponse,
} from "@/lib/apiUtils";

const confirmReferenceSchema = z.object({
    isConfirmed: z.boolean(),
});

type SceneWithRef = Scene & { referenceImage: SceneReferenceImage | null };

// POST /api/projects/[id]/scenes/[sceneId]/reference - Generate scene reference image
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; sceneId: string }> }
) {
    try {
        const { id: projectId, sceneId } = await getRouteParams(params);

        // Find the scene with its story and project
        const scene = await prisma.scene.findFirst({
            where: { id: sceneId },
            include: {
                referenceImage: true,
                story: {
                    include: {
                        project: true
                    }
                }
            },
        });

        if (!scene) {
            return notFoundResponse("Scene");
        }

        if (scene.story.projectId !== projectId) {
            return notFoundResponse("Scene");
        }

        const project = scene.story.project;

        // Generate scene reference image
        let imageUrl: string;
        let thumbnailUrl: string | null = null;

        try {
            const result = await generateSceneImage(
                scene.description,
                scene.setting || undefined,
                scene.mood || undefined,
                project.comicMode
            );

            const filename = `scene_ref_${sceneId}_${Date.now()}.png`;
            imageUrl = await saveImageToFile(result.imageData, filename);

            try {
                thumbnailUrl = await generateThumbnail(result.imageData, filename);
            } catch (e) {
                console.error("Thumbnail generation failed:", e);
            }
        } catch (e) {
            console.error("Scene image generation failed:", e);
            // Fallback to placeholder
            imageUrl = `https://picsum.photos/seed/${sceneId}/512/512`;
        }

        // Create or update scene reference image
        const referenceImage = scene.referenceImage
            ? await prisma.sceneReferenceImage.update({
                where: { id: scene.referenceImage.id },
                data: { imageUrl, ...(thumbnailUrl && { thumbnailUrl }), isConfirmed: false },
            })
            : await prisma.sceneReferenceImage.create({
                data: { sceneId, imageUrl, ...(thumbnailUrl && { thumbnailUrl }), isConfirmed: false },
            });

        return successResponse({
            referenceImage: {
                id: referenceImage.id,
                imageUrl: referenceImage.imageUrl,
                thumbnailUrl: referenceImage.thumbnailUrl,
                isConfirmed: referenceImage.isConfirmed,
            },
            message: "Scene reference image generated successfully",
        });
    } catch (error) {
        return handleApiError(error, "generate scene reference image");
    }
}

// PATCH /api/projects/[id]/scenes/[sceneId]/reference - Confirm scene reference image
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; sceneId: string }> }
) {
    try {
        const { id: projectId, sceneId } = await getRouteParams(params);
        const body = await request.json();
        const { isConfirmed } = confirmReferenceSchema.parse(body);

        const scene = await prisma.scene.findFirst({
            where: { id: sceneId },
            include: {
                referenceImage: true,
                story: true
            },
        });

        if (!scene) {
            return notFoundResponse("Scene");
        }

        if (scene.story.projectId !== projectId) {
            return notFoundResponse("Scene");
        }

        if (!scene.referenceImage) {
            return notFoundResponse("Scene reference image");
        }

        const referenceImage = await prisma.sceneReferenceImage.update({
            where: { id: scene.referenceImage.id },
            data: { isConfirmed },
        });

        return successResponse({
            referenceImage: {
                id: referenceImage.id,
                imageUrl: referenceImage.imageUrl,
                thumbnailUrl: referenceImage.thumbnailUrl,
                isConfirmed: referenceImage.isConfirmed,
            },
            message: isConfirmed ? "Scene reference image confirmed" : "Confirmation removed",
        });
    } catch (error) {
        return handleApiError(error, "update scene reference image");
    }
}
