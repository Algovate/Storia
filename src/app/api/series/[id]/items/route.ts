import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse } from "@/lib/api/utils";
import { createSeriesItemSchema } from "@/lib/series/validation";
import { requireSeriesOwnership } from "@/lib/auth/utils";

// GET /api/series/[id]/items - list items under a series
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;
    try {
        const authResult = await requireSeriesOwnership(id);
        if (authResult instanceof NextResponse) return authResult;

        const items = await prisma.seriesItem.findMany({
            where: { seriesId: id },
            orderBy: { createdAt: 'desc' }
        });
        
        return successResponse(items);
    } catch (error) {
        return handleApiError(error, "fetch series items");
    }
}

// POST /api/series/[id]/items - create an item template for the series
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    try {
        const authResult = await requireSeriesOwnership(id);
        if (authResult instanceof NextResponse) return authResult;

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
