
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

const generateItemSchema = z.object({
    regenerate: z.boolean().optional(),
    description: z.string().optional(),
    category: z.string().optional(),
    itemName: z.string().optional(),
    editInstruction: z.string().optional(),
    generationType: z.enum(["single", "sheet"]).optional(),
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
