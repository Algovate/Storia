import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, notFoundResponse, noContentResponse } from "@/lib/api/utils";
import { z } from "zod";

const updateElementSchema = z.object({
    description: z.string().min(1).max(500).optional(),
    notes: z.string().max(1000).optional().nullable(),
});

const addVariationSchema = z.object({
    episodeId: z.string().min(1),
    howVaried: z.string().min(1).max(200),
});

// GET /api/series/[id]/used-elements/[elementId] - Get single element
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; elementId: string }> }
) {
    const { id: seriesId, elementId } = await params;
    try {
        const element = await prisma.usedElement.findFirst({
            where: { id: elementId, seriesId },
        });

        if (!element) {
            return notFoundResponse("UsedElement");
        }

        return successResponse({
            ...element,
            variations: element.variations ? JSON.parse(element.variations) : [],
        });
    } catch (error) {
        return handleApiError(error, "fetch used element");
    }
}

// PATCH /api/series/[id]/used-elements/[elementId] - Update element
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; elementId: string }> }
) {
    const { id: seriesId, elementId } = await params;
    try {
        const existing = await prisma.usedElement.findFirst({
            where: { id: elementId, seriesId },
        });

        if (!existing) {
            return notFoundResponse("UsedElement");
        }

        const body = await request.json();
        const data = updateElementSchema.parse(body);

        const updated = await prisma.usedElement.update({
            where: { id: elementId },
            data: {
                description: data.description,
            },
        });

        return successResponse({
            ...updated,
            variations: updated.variations ? JSON.parse(updated.variations) : [],
        });
    } catch (error) {
        return handleApiError(error, "update used element");
    }
}

// POST /api/series/[id]/used-elements/[elementId] - Add variation
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; elementId: string }> }
) {
    const { id: seriesId, elementId } = await params;
    try {
        const existing = await prisma.usedElement.findFirst({
            where: { id: elementId, seriesId },
        });

        if (!existing) {
            return notFoundResponse("UsedElement");
        }

        const body = await request.json();
        const data = addVariationSchema.parse(body);

        const currentVariations = existing.variations
            ? JSON.parse(existing.variations)
            : [];

        const updated = await prisma.usedElement.update({
            where: { id: elementId },
            data: {
                usageCount: { increment: 1 },
                variations: JSON.stringify([...currentVariations, data]),
            },
        });

        return successResponse({
            ...updated,
            variations: JSON.parse(updated.variations || "[]"),
        });
    } catch (error) {
        return handleApiError(error, "add variation to element");
    }
}

// DELETE /api/series/[id]/used-elements/[elementId] - Delete element
export async function DELETE(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; elementId: string }> }
) {
    const { id: seriesId, elementId } = await params;
    try {
        const existing = await prisma.usedElement.findFirst({
            where: { id: elementId, seriesId },
        });

        if (!existing) {
            return notFoundResponse("UsedElement");
        }

        await prisma.usedElement.delete({ where: { id: elementId } });
        return noContentResponse();
    } catch (error) {
        return handleApiError(error, "delete used element");
    }
}
