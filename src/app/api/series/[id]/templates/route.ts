import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, notFoundResponse, successResponse } from "@/lib/api/utils";
import { z } from "zod";

const createTemplateSchema = z.object({
    name: z.string().min(1, "Name is required"),
    description: z.string().optional(),
    structure: z.any().optional(), // JSON object
    requiredCharacters: z.array(z.string()).optional(),
    forbiddenElements: z.array(z.string()).optional(),
    toneGuidance: z.string().optional(),
    lengthGuidance: z.string().optional(),
    genre: z.string().optional(),
    examplePrompt: z.string().optional(),
});

function toJsonString(value: unknown): string | null {
    if (value === undefined || value === null) return null;
    if (typeof value === "string") return value;
    return JSON.stringify(value);
}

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
        const series = await prisma.series.findUnique({
            where: { id },
            include: { storyTemplates: { orderBy: { createdAt: "desc" } } },
        });
        if (!series) {
            return notFoundResponse("Series");
        }
        return successResponse(series.storyTemplates);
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
        const series = await prisma.series.findUnique({ where: { id } });
        if (!series) {
            return notFoundResponse("Series");
        }

        const body = await request.json();
        const data = createTemplateSchema.parse(body);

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
