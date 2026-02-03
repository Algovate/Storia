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
import { getStyleContext } from "@/lib/style/composer";
import type { RepresentationType } from "@/lib/style/profiles";
import { loadStyleReferenceImages } from "@/lib/tasks/handlers/image/utils";

const confirmReferenceSchema = z.object({
    isConfirmed: z.boolean(),
});

const generateSceneSchema = z.object({
    dryRun: z.boolean().optional(),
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
        const body = await request.json().catch(() => ({}));
        const requestData = generateSceneSchema.parse(body);

        // --- DRY RUN LOGIC START ---
        if (requestData.dryRun) {
            // Load episode with series for style context
            const episodeWithSeries = await prisma.episode.findUnique({
                where: { id: episodeId },
                include: {
                    series: {
                        select: {
                            colorPalette: true,
                            lightingStyle: true,
                            textureStyle: true,
                            globalNegativePrompt: true,
                            styleReferenceImages: true,
                            styleLocks: true,
                            stylePreset: true,
                            styleDetail: true,
                            cinematicStyle: true,
                            toneGuideline: true,
                        }
                    }
                }
            });

            if (!episodeWithSeries) {
                return notFoundResponse("Episode");
            }

            // 1. Resolve Style Context
            const styleContext = getStyleContext({
                ...episodeWithSeries,
                representationType: episodeWithSeries.representationType as RepresentationType,
                series: episodeWithSeries.series
            });

            // 2. Load style reference images
            const styleReferenceImageDataArray = await loadStyleReferenceImages(
                episodeWithSeries.styleReferenceImages,
                episodeWithSeries.series?.styleReferenceImages,
                undefined,
                undefined,
                "scene-dry-run"
            );

            // Fix: Prepend Data URI scheme to raw base64 data to prevent 431 Request Header Fields Too Large errors
            const processedStyleReferenceImages = styleReferenceImageDataArray.map(img =>
                img.startsWith("data:") ? img : `data:image/png;base64,${img}`
            );

            // 3. Get scene setting
            const setting = getSceneLocationSetting(scene);

            // 4. Prepare generation context
            const { prepareSceneGenerationContext } = await import("@/lib/ai/imageGenerator");
            const context = await prepareSceneGenerationContext(
                scene.description || "",
                setting || undefined,
                scene.mood || undefined,
                styleContext,
                processedStyleReferenceImages.length > 0 ? processedStyleReferenceImages : undefined,
                episodeWithSeries.imageGenModel || undefined,
                episodeWithSeries.aspectRatio || undefined
            );

            return successResponse({
                dryRun: true,
                prompt: context.prompt,
                referenceImages: context.referenceImages,
                inputs: context.inputs,

                // Metadata for dry run display
                mediaType: 'image' as const,
                metadata: {
                    episodeTitle: episodeWithSeries.name,
                    sceneNumber: scene.order !== undefined ? scene.order + 1 : undefined,
                    sceneName: scene.name || scene.episodeLocation?.name || undefined,
                    generationType: '场景参考图生成',
                }
            });
        }
        // --- DRY RUN LOGIC END ---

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
