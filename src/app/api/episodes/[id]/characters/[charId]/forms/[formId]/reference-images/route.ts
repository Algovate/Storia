import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, notFoundResponse, getRouteParams, errorResponse } from "@/lib/api/utils";
import { requireEpisodeOwnership } from "@/lib/auth/utils";
import { characterFormReferenceImageSelect } from "@/lib/infra/queryBuilders";
import { z } from "zod";

const uploadImageSchema = z.object({
    imageUrl: z.string().url("Invalid image URL"),
    thumbnailUrl: z.string().url().optional().nullable(),
    imageType: z.enum(["portrait", "sheet", "other"]).optional().default("sheet"),
    isConfirmed: z.boolean().optional().default(false),
});

// POST /api/episodes/[id]/characters/[charId]/forms/[formId]/reference-images - Upload reference image for a form
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string; formId: string }> }
) {
    try {
        const { id, charId, formId } = await getRouteParams(params);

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

        const body = await request.json();
        const validated = uploadImageSchema.parse(body);

        // Create the reference image
        const referenceImage = await prisma.characterFormReferenceImage.create({
            data: {
                characterFormId: formId,
                imageUrl: validated.imageUrl,
                thumbnailUrl: validated.thumbnailUrl || null,
                imageType: validated.imageType,
                isConfirmed: validated.isConfirmed,
            },
            select: characterFormReferenceImageSelect,
        });

        return successResponse(referenceImage, 201);
    } catch (error) {
        if (error instanceof z.ZodError) {
            return errorResponse(error.errors.map(e => e.message).join(", "), 400);
        }
        return handleApiError(error, "upload character form reference image");
    }
}

// GET /api/episodes/[id]/characters/[charId]/forms/[formId]/reference-images - Get all reference images for a form
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string; formId: string }> }
) {
    try {
        const { id, charId, formId } = await getRouteParams(params);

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

        // Get all reference images for this form
        const images = await prisma.characterFormReferenceImage.findMany({
            where: { characterFormId: formId },
            select: characterFormReferenceImageSelect,
            orderBy: { createdAt: "desc" },
        });

        return successResponse(images);
    } catch (error) {
        return handleApiError(error, "fetch character form reference images");
    }
}
