import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, errorResponse } from "@/lib/api/utils";
import { z } from "zod";

// Validation schemas
const createPlotThreadSchema = z.object({
    name: z.string().min(1).max(100),
    description: z.string().max(500).optional().nullable(),
    threadType: z.enum(["main", "sub", "character", "mystery"]).default("main"),
    status: z.enum(["setup", "developing", "climax", "resolved", "abandoned"]).default("setup"),
    priority: z.number().int().min(0).max(100).default(0),
    notes: z.string().max(1000).optional().nullable(),
});

const updatePlotThreadSchema = createPlotThreadSchema.partial();

// GET /api/series/[id]/plot-threads - List all plot threads for a series
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: seriesId } = await params;
    try {
        const plotThreads = await prisma.plotThread.findMany({
            where: { seriesId },
            include: {
                episodes: {
                    select: {
                        id: true,
                        episodeId: true,
                        touchType: true,
                        significance: true,
                        notes: true,
                    },
                },
            },
            orderBy: [
                { priority: "desc" },
                { createdAt: "asc" },
            ],
        });

        return successResponse(plotThreads);
    } catch (error) {
        return handleApiError(error, "fetch plot threads");
    }
}

// POST /api/series/[id]/plot-threads - Create a new plot thread
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: seriesId } = await params;
    try {
        // Verify series exists
        const series = await prisma.series.findUnique({ where: { id: seriesId } });
        if (!series) {
            return errorResponse("Series not found", 404);
        }

        const body = await request.json();
        const data = createPlotThreadSchema.parse(body);

        const plotThread = await prisma.plotThread.create({
            data: {
                seriesId,
                name: data.name,
                description: data.description,
                threadType: data.threadType,
                status: data.status,
                priority: data.priority,
                notes: data.notes,
            },
            include: {
                episodes: true,
            },
        });

        return successResponse(plotThread, 201);
    } catch (error) {
        return handleApiError(error, "create plot thread");
    }
}
