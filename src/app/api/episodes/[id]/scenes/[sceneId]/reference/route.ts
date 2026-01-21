import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { z } from "zod";

import {
    getRouteParams,
    handleApiError,
    successResponse,
    notFoundResponse,
} from "@/lib/api/utils";
import { getSceneLocationSetting } from "@/lib/scene/utils";
import { AsyncTaskType } from "@prisma/client";

const confirmReferenceSchema = z.object({
    isConfirmed: z.boolean(),
});

// POST /api/episodes/[id]/scenes/[sceneId]/reference - Generate scene reference image
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; sceneId: string }> }
) {
    try {
        const { id: episodeId, sceneId } = await getRouteParams(params);

        // Find the scene with its story and episode
        const scene = await prisma.scene.findFirst({
            where: { id: sceneId },
            include: {
                referenceImage: true,
                episodeLocation: true,
                story: {
                    include: {
                        episode: true
                    }
                }
            },
        });

        if (!scene) {
            return notFoundResponse("Scene");
        }

        if (scene.story.episodeId !== episodeId) {
            return notFoundResponse("Scene");
        }

        const episode = scene.story.episode;

        // Create async task for image generation
        const task = await prisma.asyncTask.create({
            data: {
                episodeId,
                type: AsyncTaskType.IMAGE_GENERATION,
                status: "PENDING",
                metadata: JSON.stringify({
                    sceneId,
                    description: scene.description,
                    setting: getSceneLocationSetting(scene),
                    mood: scene.mood,
                    imageGenModel: episode.imageGenModel,
                    aspectRatio: episode.aspectRatio,
                }),
            },
        });

        return successResponse({
            taskId: task.id,
            message: "Scene reference generation started",
        }, 202);
    } catch (error) {
        return handleApiError(error, "generate scene reference image");
    }
}

// PATCH /api/episodes/[id]/scenes/[sceneId]/reference - Confirm scene reference image
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; sceneId: string }> }
) {
    try {
        const { id: episodeId, sceneId } = await getRouteParams(params);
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

        if (scene.story.episodeId !== episodeId) {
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
