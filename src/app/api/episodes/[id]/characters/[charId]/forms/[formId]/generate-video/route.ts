import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { AsyncTaskType } from "@prisma/client";
import {
    getRouteParams,
    handleApiError,
    successResponse,
    notFoundResponse,
    badRequestResponse,
} from "@/lib/api/utils";
import { requireEpisodeOwnership } from "@/lib/auth/utils";

// POST /api/episodes/[id]/characters/[charId]/forms/[formId]/generate-video
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string; formId: string }> }
) {
    try {
        const { id: episodeId, charId, formId } = await getRouteParams(params);

        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof Response) return authResult;

        const character = await prisma.character.findFirst({
            where: { id: charId, episodeId },
        });
        if (!character) return notFoundResponse("Character");

        const form = await prisma.characterForm.findFirst({
            where: { id: formId, characterId: charId },
        });
        if (!form) return notFoundResponse("Character form");

        // Ensure we have a source image
        // Priority: Three View > Face Sheet > Others
        const sourceImageUrl = form.threeViewImageUrl || form.faceSheetImageUrl || form.actionPoseImageUrl || form.outfitDesignImageUrl;

        if (!sourceImageUrl) {
            return badRequestResponse("A static reference image (Three View, Face Sheet, etc.) is required to generate a reference video.");
        }

        // Create task
        // We defaults to yunwu-sora-2 for character reference as it supports visual consistency well
        const task = await prisma.asyncTask.create({
            data: {
                episodeId,
                type: AsyncTaskType.VIDEO_GENERATION,
                status: "PENDING",
                metadata: JSON.stringify({
                    subType: "CHARACTER_REF_VIDEO",
                    characterId: charId,
                    formId: formId,
                    sourceImageUrl,
                    model: "yunwu-sora-2"
                }),
            },
        });

        return successResponse({
            taskId: task.id,
            message: "Character reference video generation started",
        });

    } catch (error) {
        return handleApiError(error, "generate character reference video");
    }
}
