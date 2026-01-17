import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, notFoundResponse, successResponse } from "@/lib/api/utils";
import { createSeriesLocationSchema } from "@/lib/schemas/seriesSchemas";

// GET /api/series/[id]/locations - list locations under a series
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;
    try {
        const series = await prisma.series.findUnique({
            where: { id },
            include: { locations: true },
        });
        if (!series) {
            return notFoundResponse("Series");
        }
        return successResponse(series.locations);
    } catch (error) {
        return handleApiError(error, "fetch series locations");
    }
}

// POST /api/series/[id]/locations - create a location template for the series
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    try {
        const series = await prisma.series.findUnique({ where: { id } });
        if (!series) {
            return notFoundResponse("Series");
        }

        const body = await request.json();
        const data = createSeriesLocationSchema.parse(body);

        const location = await prisma.seriesLocation.create({
            data: {
                seriesId: id,
                name: data.name,
                description: data.description,
                setting: data.setting,
                mood: data.mood,
                imageUrl: data.imageUrl ?? undefined,
                thumbnailUrl: data.thumbnailUrl ?? undefined,
            },
        });

        return successResponse(location, 201);
    } catch (error) {
        return handleApiError(error, "create series location");
    }
}
