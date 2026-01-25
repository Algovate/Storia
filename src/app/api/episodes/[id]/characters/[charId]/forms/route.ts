import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, notFoundResponse, getRouteParams, errorResponse } from "@/lib/api/utils";
import { requireEpisodeOwnership } from "@/lib/auth/utils";
import { characterFormQuery } from "@/lib/infra/queryBuilders";
import { z } from "zod";

const createFormSchema = z.object({
    name: z.string().min(1, "Form name is required"),
    description: z.string().optional().nullable(),
    appearance: z.string().min(1, "Appearance is required"),
    clothing: z.string().min(1, "Clothing is required"),
    colors: z.string().min(1, "Colors is required"),
    isDefault: z.boolean().optional().default(false),
    order: z.number().optional().default(0),
});

const updateFormSchema = createFormSchema.partial().extend({
    name: z.string().min(1).optional(),
});

// GET /api/episodes/[id]/characters/[charId]/forms - Get all forms for a character
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string }> }
) {
    try {
        const { id, charId } = await getRouteParams(params);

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

        // Get all forms for this character
        const forms = await prisma.characterForm.findMany({
            where: { characterId: charId },
            select: characterFormQuery().select,
            orderBy: [
                { isDefault: "desc" as const },
                { order: "asc" as const },
                { name: "asc" as const },
            ],
        });

        return successResponse(forms);
    } catch (error) {
        return handleApiError(error, "fetch character forms");
    }
}

// POST /api/episodes/[id]/characters/[charId]/forms - Create a new form
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; charId: string }> }
) {
    try {
        const { id, charId } = await getRouteParams(params);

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

        const body = await request.json();
        const validated = createFormSchema.parse(body);

        // If this is set as default, unset other default forms
        if (validated.isDefault) {
            await prisma.characterForm.updateMany({
                where: {
                    characterId: charId,
                    isDefault: true,
                },
                data: {
                    isDefault: false,
                },
            });
        }

        // Create the form
        const form = await prisma.characterForm.create({
            data: {
                characterId: charId,
                name: validated.name,
                description: validated.description || null,
                appearance: validated.appearance,
                clothing: validated.clothing,
                colors: validated.colors,
                isDefault: validated.isDefault,
                order: validated.order,
            },
            select: characterFormQuery().select,
        });

        return successResponse(form, 201);
    } catch (error) {
        if (error instanceof z.ZodError) {
            return errorResponse(error.errors.map(e => e.message).join(", "), 400);
        }
        return handleApiError(error, "create character form");
    }
}
