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
    personality: z.string().optional().nullable(),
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

        // If setting as default (passed via custom property or separate logic, 
        // but since isDefault is removed from schema, we might need a separate endpoint 
        // or just ignore it here if the UI handles it via PATCH /character).
        // For now, assuming PATCH /character updates defaultFormId.
        // If this endpoint was used to set default, we should check if 'isDefault' 
        // was intended to be passed differently. 
        // Given constraint: schema removed isDefault. 
        // If client sends isDefault, it's stripped by updateFormSchema (if valid zod).
        // If we need to support "set as default" here, we'd need to add it to schema 
        // but NOT map it to prisma update.

        // However, checking previous error, 'isDefault' does not exist in WhereInput. 
        // So I will remove the legacy sync block completely.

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
        console.log(`[FormDelete] Request to delete form ${formId} for char ${charId}`);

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
            console.log(`[FormDelete] Character ${charId} not found`);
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
            console.log(`[FormDelete] Form ${formId} not found`);
            return notFoundResponse("Character form");
        }

        // Phase 2: Check if this is the default form via defaultFormId
        const isDefault = character.defaultFormId === formId;

        if (isDefault) {
            // Find other candidates to promote
            const otherForms = await prisma.characterForm.findMany({
                where: {
                    characterId: charId,
                    id: { not: formId }
                },
                take: 1
            });

            if (otherForms.length > 0) {
                const newDefault = otherForms[0];
                console.log(`[FormDelete] Deleting default form. Auto-promoting ${newDefault.name} (${newDefault.id})`);

                // Promote new form
                await prisma.character.update({
                    where: { id: charId },
                    data: { defaultFormId: newDefault.id }
                });
            } else {
                // No other forms. Character becomes formless (defaultFormId = null)
                // We allow this as per user requirement (Zero Forms state)
                console.log(`[FormDelete] Deleting last default form. Character becomes formless.`);
                await prisma.character.update({
                    where: { id: charId },
                    data: { defaultFormId: null }
                });
            }
        }

        // Delete the form (cascade will delete reference images)
        console.log(`[FormDelete] Deleting form ${formId}...`);
        await prisma.characterForm.delete({
            where: { id: formId },
        });
        console.log(`[FormDelete] Form deleted successfully`);

        return successResponse({ success: true });
    } catch (error) {
        console.error(`[FormDelete] Error deleting form:`, error);
        return handleApiError(error, "delete character form");
    }
}
