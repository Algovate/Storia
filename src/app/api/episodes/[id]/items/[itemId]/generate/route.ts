
import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { z } from "zod";
import { AsyncTaskType } from "@prisma/client";
import {
    getRouteParams,
    handleApiError,
    successResponse,
    notFoundResponse,
} from "@/lib/api/utils";
import { getStyleContext } from "@/lib/style/composer";
import type { RepresentationType } from "@/lib/style/profiles";
import { loadStyleReferenceImages } from "@/lib/tasks/handlers/image/utils";

const generateItemSchema = z.object({
    regenerate: z.boolean().optional(),
    description: z.string().optional(),
    category: z.string().optional(),
    itemName: z.string().optional(),
    editInstruction: z.string().optional(),
    generationType: z.enum(["single", "sheet"]).optional(),
    dryRun: z.boolean().optional(),
});

// POST /api/episodes/[id]/items/[itemId]/generate - Generate item image (async)
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; itemId: string }> }
) {
    try {
        const { id: episodeId, itemId } = await getRouteParams(params);
        const body = await request.json().catch(() => ({}));
        const requestData = generateItemSchema.parse(body);

        const item = await prisma.episodeItem.findUnique({
            where: { id: itemId },
        });

        if (!item || item.episodeId !== episodeId) {
            return notFoundResponse("EpisodeItem");
        }

        // Fetch episode config
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
        });

        // Use update data if provided
        const description = requestData.description !== undefined ? requestData.description : item.description;
        const category = requestData.category !== undefined ? requestData.category : item.category;
        const itemName = requestData.itemName !== undefined ? requestData.itemName : item.name;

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
                "item-dry-run"
            );

            // Fix: Prepend Data URI scheme to raw base64 data to prevent 431 Request Header Fields Too Large errors
            const processedStyleReferenceImages = styleReferenceImageDataArray.map(img =>
                img.startsWith("data:") ? img : `data:image/png;base64,${img}`
            );

            // 3. Prepare generation context
            const { prepareItemGenerationContext } = await import("@/lib/ai/imageGenerator");
            const context = await prepareItemGenerationContext(
                itemName,
                description || "",
                category || "other",
                styleContext,
                processedStyleReferenceImages.length > 0 ? processedStyleReferenceImages : undefined,
                (episodeWithSeries as { imageGenModel?: string } | null)?.imageGenModel,
                requestData.generationType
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
                    itemName: itemName,
                    generationType: '物品参考图生成',
                    category: category || undefined,
                }
            });
        }
        // --- DRY RUN LOGIC END ---

        // If data updated, save to DB
        if (requestData.description !== undefined || requestData.category !== undefined || requestData.itemName !== undefined) {
            await prisma.episodeItem.update({
                where: { id: itemId },
                data: {
                    name: itemName,
                    description,
                    category
                }
            });
        }

        // Create async task
        const task = await prisma.asyncTask.create({
            data: {
                episodeId,
                type: AsyncTaskType.IMAGE_GENERATION,
                status: "PENDING",
                metadata: JSON.stringify({
                    subType: "ITEM_REF",
                    itemId,
                    itemName,
                    description: description || "",
                    category: category || "other",
                    imageGenModel: (episode as { imageGenModel?: string } | null)?.imageGenModel,
                    editInstruction: requestData.editInstruction,
                    generationType: requestData.generationType,
                }),
            },
        });

        return successResponse({
            taskId: task.id,
            message: "Item image generation started",
        }, 202);

    } catch (error) {
        return handleApiError(error, "generate item image");
    }
}
