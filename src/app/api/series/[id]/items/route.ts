import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, notFoundResponse, successResponse } from "@/lib/api/utils";
import {
    createSeriesItemSchema,
} from "@/lib/schemas/seriesSchemas";

function toJsonString(value: unknown) {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value === "string") return value;
    try {
        return JSON.stringify(value);
    } catch {
        return null;
    }
}

// GET /api/series/[id]/items - list items under a series
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;
    try {
        const series = await prisma.series.findUnique({
            where: { id },
            include: { items: true },
        });
        if (!series) {
            return notFoundResponse("Series");
        }
        return successResponse(series.items);
    } catch (error) {
        return handleApiError(error, "fetch series items");
    }
}

// POST /api/series/[id]/items - create an item template for the series
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    try {
        const series = await prisma.series.findUnique({ where: { id } });
        if (!series) {
            return notFoundResponse("Series");
        }

        const body = await request.json();
        const data = createSeriesItemSchema.parse(body);

        const item = await prisma.seriesItem.create({
            data: {
                seriesId: id,
                name: data.name,
                description: data.description,
                category: data.category,
                imageUrl: data.imageUrl ?? undefined,
                thumbnailUrl: data.thumbnailUrl ?? undefined,
            },
        });

        return successResponse(item, 201);
    } catch (error) {
        return handleApiError(error, "create series item");
    }
}
