import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, errorResponse } from "@/lib/api/utils";
import { z } from "zod";

const outlineSchema = z.object({
    logline: z.string().optional().nullable(),
    genre: z.string().optional().nullable(),
    targetLength: z.number().int().optional().nullable(),
    rawOutline: z.string().optional().nullable(),
    parsedArcs: z.any().optional().nullable(), // Allow any JSON-serializable value
});

// GET /api/series/[id]/outline - Get series outline
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: seriesId } = await params;
    try {
        const outline = await prisma.seriesOutline.findUnique({
            where: { seriesId },
            include: {
                episodeBriefs: {
                    orderBy: { episodeNumber: "asc" },
                },
            },
        });

        // Return null if no outline exists yet
        if (!outline) {
            return successResponse({});
        }

        return successResponse(outline);
    } catch (error) {
        return handleApiError(error, "fetch series outline");
    }
}

// PUT /api/series/[id]/outline - Create or update series outline
export async function PUT(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: seriesId } = await params;
    try {
        const series = await prisma.series.findUnique({ where: { id: seriesId } });
        if (!series) {
            return errorResponse("Series not found", 404);
        }

        const body = await request.json();
        const data = outlineSchema.parse(body);

        // Upsert: create if not exists, update if exists
        const outline = await prisma.seriesOutline.upsert({
            where: { seriesId },
            create: {
                seriesId,
                logline: data.logline ?? "",
                genre: data.genre,
                targetLength: data.targetLength,
                rawOutline: data.rawOutline,
                parsedArcs: data.parsedArcs ? JSON.stringify(data.parsedArcs) : null,
            },
            update: {
                logline: data.logline ?? "",
                genre: data.genre,
                targetLength: data.targetLength,
                rawOutline: data.rawOutline,
                parsedArcs: data.parsedArcs ? JSON.stringify(data.parsedArcs) : null,
            },
            include: {
                episodeBriefs: {
                    orderBy: { episodeNumber: "asc" },
                },
            },
        });

        return successResponse(outline);
    } catch (error) {
        return handleApiError(error, "save series outline");
    }
}
