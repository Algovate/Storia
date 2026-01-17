import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, notFoundResponse, successResponse } from "@/lib/api/utils";
import { z } from "zod";

const updateTemplateSchema = z.object({
    name: z.string().min(1).optional(),
    description: z.string().optional().nullable(),
    structure: z.any().optional(),
    requiredCharacters: z.array(z.string()).optional().nullable(),
    forbiddenElements: z.array(z.string()).optional().nullable(),
    toneGuidance: z.string().optional().nullable(),
    lengthGuidance: z.string().optional().nullable(),
    genre: z.string().optional().nullable(),
    examplePrompt: z.string().optional().nullable(),
});

function toJsonString(value: unknown): string | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value === "string") return value;
    return JSON.stringify(value);
}

/**
 * GET /api/series/[id]/templates/[templateId]
 * Get a specific story template
 */
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; templateId: string }> }
) {
    const { id, templateId } = await params;
    try {
        const template = await prisma.seriesStoryTemplate.findFirst({
            where: { id: templateId, seriesId: id },
        });
        if (!template) {
            return notFoundResponse("Template");
        }
        return successResponse(template);
    } catch (error) {
        return handleApiError(error, "fetch story template");
    }
}

/**
 * PATCH /api/series/[id]/templates/[templateId]
 * Update a story template
 */
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; templateId: string }> }
) {
    const { id, templateId } = await params;
    try {
        const existing = await prisma.seriesStoryTemplate.findFirst({
            where: { id: templateId, seriesId: id },
        });
        if (!existing) {
            return notFoundResponse("Template");
        }

        const body = await request.json();
        const data = updateTemplateSchema.parse(body);

        const updated = await prisma.seriesStoryTemplate.update({
            where: { id: templateId },
            data: {
                name: data.name,
                description: data.description,
                structure: toJsonString(data.structure),
                requiredCharacters: toJsonString(data.requiredCharacters),
                forbiddenElements: toJsonString(data.forbiddenElements),
                toneGuidance: data.toneGuidance,
                lengthGuidance: data.lengthGuidance,
                genre: data.genre,
                examplePrompt: data.examplePrompt,
            },
        });

        return successResponse(updated);
    } catch (error) {
        return handleApiError(error, "update story template");
    }
}

/**
 * DELETE /api/series/[id]/templates/[templateId]
 * Delete a story template
 */
export async function DELETE(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; templateId: string }> }
) {
    const { id, templateId } = await params;
    try {
        const existing = await prisma.seriesStoryTemplate.findFirst({
            where: { id: templateId, seriesId: id },
        });
        if (!existing) {
            return notFoundResponse("Template");
        }

        await prisma.seriesStoryTemplate.delete({
            where: { id: templateId },
        });

        return successResponse({ deleted: true });
    } catch (error) {
        return handleApiError(error, "delete story template");
    }
}
