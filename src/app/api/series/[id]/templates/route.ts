import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse } from "@/lib/api/utils";
import { createSeriesStoryTemplateSchema } from "@/lib/series/validation";
import { requireSeriesOwnership } from "@/lib/auth/utils";
import { toJsonString } from "@/lib/utils/serialization";

/**
 * GET /api/series/[id]/templates
 * List all story templates for a series
 */
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;
    try {
        const authResult = await requireSeriesOwnership(id);
        if (authResult instanceof NextResponse) return authResult;

        const templates = await prisma.seriesStoryTemplate.findMany({
            where: { seriesId: id },
            orderBy: { createdAt: "desc" }
        });
        
        return successResponse(templates);
    } catch (error) {
        return handleApiError(error, "fetch story templates");
    }
}

/**
 * POST /api/series/[id]/templates
 * Create a new story template for the series
 */
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;
    try {
        const authResult = await requireSeriesOwnership(id);
        if (authResult instanceof NextResponse) return authResult;

        const body = await request.json();
        const data = createSeriesStoryTemplateSchema.parse(body);

        const template = await prisma.seriesStoryTemplate.create({
            data: {
                seriesId: id,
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

        return successResponse(template, 201);
    } catch (error) {
        return handleApiError(error, "create story template");
    }
}
