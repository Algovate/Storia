import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, notFoundResponse, getRouteParams, errorResponse } from "@/lib/api/utils";
import { requireEpisodeOwnership } from "@/lib/auth/utils";
import { characterFormReferenceImageSelect } from "@/lib/infra/queryBuilders";
import { z } from "zod";

const updateImageSchema = z.object({
    imageUrl: z.string().url().optional(),
    thumbnailUrl: z.string().url().optional().nullable(),
    imageType: z.enum(["portrait", "sheet", "other"]).optional(),
    isConfirmed: z.boolean().optional(),
}).partial();

// PATCH /api/episodes/[id]/characters/[charId]/forms/[formId]/reference-images/[imageId] - Update reference image
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string; formId: string; imageId: string }> }
) {
    try {
        const { id, charId, formId, imageId } = await getRouteParams(params);

        // Check episode ownership
        const authResult = await requireEpisodeOwnership(id);
        if (authResult instanceof Response) return authResult;

        // Verify character exists and belongs to episode
        const character = await prisma.character.findFirst({
            where: {
                id: charId,
                episodeId: id,
            },
        });

        if (!character) {
            return notFoundResponse("Character");
        }

        // Verify form exists
        const form = await prisma.characterForm.findFirst({
            where: {
                id: formId,
                characterId: charId,
            },
        });

        if (!form) {
            return notFoundResponse("Character form");
        }

        // Verify image exists
        const existingImage = await prisma.characterFormReferenceImage.findFirst({
            where: {
                id: imageId,
                characterFormId: formId,
            },
        });

        if (!existingImage) {
            return notFoundResponse("Reference image");
        }

        const body = await request.json();
        const validated = updateImageSchema.parse(body);

        // Update the image
        const image = await prisma.characterFormReferenceImage.update({
            where: { id: imageId },
            data: validated,
            select: characterFormReferenceImageSelect,
        });

        return successResponse(image);
    } catch (error) {
        if (error instanceof z.ZodError) {
            return errorResponse(error.errors.map(e => e.message).join(", "), 400);
        }
        return handleApiError(error, "update character form reference image");
    }
}

// DELETE /api/episodes/[id]/characters/[charId]/forms/[formId]/reference-images/[imageId] - Delete reference image
export async function DELETE(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string; formId: string; imageId: string }> }
) {
    try {
        const { id, charId, formId, imageId } = await getRouteParams(params);

        // Check episode ownership
        const authResult = await requireEpisodeOwnership(id);
        if (authResult instanceof Response) return authResult;

        // Verify character exists and belongs to episode
        const character = await prisma.character.findFirst({
            where: {
                id: charId,
                episodeId: id,
            },
        });

        if (!character) {
            return notFoundResponse("Character");
        }

        // Verify form exists
        const form = await prisma.characterForm.findFirst({
            where: {
                id: formId,
                characterId: charId,
            },
        });

        if (!form) {
            return notFoundResponse("Character form");
        }

        // Verify image exists
        const image = await prisma.characterFormReferenceImage.findFirst({
            where: {
                id: imageId,
                characterFormId: formId,
            },
        });

        if (!image) {
            return notFoundResponse("Reference image");
        }

        // Delete the image
        await prisma.characterFormReferenceImage.delete({
            where: { id: imageId },
        });

        return successResponse({ success: true });
    } catch (error) {
        return handleApiError(error, "delete character form reference image");
    }
}
