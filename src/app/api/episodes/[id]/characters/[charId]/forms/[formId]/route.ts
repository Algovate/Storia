import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, notFoundResponse, getRouteParams, errorResponse } from "@/lib/api/utils";
import { requireEpisodeOwnership } from "@/lib/auth/utils";
import { characterFormQuery } from "@/lib/infra/queryBuilders";
import { z } from "zod";

const updateFormSchema = z.object({
    name: z.string().min(1).optional(),
    description: z.string().optional().nullable(),
    appearance: z.string().min(1).optional(),
    clothing: z.string().min(1).optional(),
    colors: z.string().min(1).optional(),
    isDefault: z.boolean().optional(),
    order: z.number().optional(),
}).partial();

// GET /api/episodes/[id]/characters/[charId]/forms/[formId] - Get a specific form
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

        // Get the form
        const form = await prisma.characterForm.findFirst({
            where: {
                id: formId,
                characterId: charId,
            },
            select: characterFormQuery().select,
        });

        if (!form) {
            return notFoundResponse("Character form");
        }

        return successResponse(form);
    } catch (error) {
        return handleApiError(error, "fetch character form");
    }
}

// PATCH /api/episodes/[id]/characters/[charId]/forms/[formId] - Update a form
export async function PATCH(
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
        const existingForm = await prisma.characterForm.findFirst({
            where: {
                id: formId,
                characterId: charId,
            },
        });

        if (!existingForm) {
            return notFoundResponse("Character form");
        }

        const body = await request.json();
        const validated = updateFormSchema.parse(body);

        // If setting as default, unset other default forms
        if (validated.isDefault === true) {
            await prisma.characterForm.updateMany({
                where: {
                    characterId: charId,
                    isDefault: true,
                    id: { not: formId },
                },
                data: {
                    isDefault: false,
                },
            });
        }

        // Update the form
        const form = await prisma.characterForm.update({
            where: { id: formId },
            data: validated,
            select: characterFormQuery().select,
        });

        return successResponse(form);
    } catch (error) {
        if (error instanceof z.ZodError) {
            return errorResponse(error.errors.map(e => e.message).join(", "), 400);
        }
        return handleApiError(error, "update character form");
    }
}

// DELETE /api/episodes/[id]/characters/[charId]/forms/[formId] - Delete a form
export async function DELETE(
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

        // Prevent deletion of default form if it's the only form
        if (form.isDefault) {
            const formCount = await prisma.characterForm.count({
                where: { characterId: charId },
            });

            if (formCount === 1) {
                return errorResponse("Cannot delete the only form. Create another form first.", 400);
            }
        }

        // Delete the form (cascade will delete reference images)
        await prisma.characterForm.delete({
            where: { id: formId },
        });

        return successResponse({ success: true });
    } catch (error) {
        return handleApiError(error, "delete character form");
    }
}
