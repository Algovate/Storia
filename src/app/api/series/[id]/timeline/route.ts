import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, notFoundResponse } from "@/lib/api/utils";
import { z } from "zod";
import { requireSeriesOwnership } from "@/lib/auth/utils";

const createEventSchema = z.object({
    eventTime: z.string().min(1).max(100),
    title: z.string().min(1).max(200),
    description: z.string().max(2000).optional().nullable(),
    sortOrder: z.number().int().default(0),
    episodeId: z.string().optional().nullable(),
    sceneId: z.string().optional().nullable(),
    locationId: z.string().optional().nullable(),
    characterIds: z.array(z.string()).optional().nullable(),
    isFlashback: z.boolean().default(false),
    isFlashforward: z.boolean().default(false),
});

// GET /api/series/[id]/timeline - Get all timeline events
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: seriesId } = await params;
    try {
        const series = await prisma.series.findUnique({
            where: { id: seriesId },
            select: { id: true },
        });

        if (!series) {
            return notFoundResponse("Series");
        }

        const events = await prisma.timelineEvent.findMany({
            where: { seriesId },
            orderBy: [
                { sortOrder: "asc" },
                { createdAt: "asc" },
            ],
        });

        // Parse JSON fields
        const enrichedEvents = events.map(event => ({
            ...event,
            characterIds: event.characterIds
                ? JSON.parse(event.characterIds)
                : [],
        }));

        return successResponse(enrichedEvents);
    } catch (error) {
        return handleApiError(error, "fetch timeline events");
    }
}

// POST /api/series/[id]/timeline - Create a new timeline event
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: seriesId } = await params;
    try {
        // Check ownership
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof NextResponse) return authResult;

        const series = await prisma.series.findUnique({
            where: { id: seriesId },
            select: { id: true },
        });

        if (!series) {
            return notFoundResponse("Series");
        }

        const body = await request.json();
        const data = createEventSchema.parse(body);

        // Get max sortOrder for auto-ordering
        let sortOrder = data.sortOrder;
        if (sortOrder === 0) {
            const maxEvent = await prisma.timelineEvent.findFirst({
                where: { seriesId },
                orderBy: { sortOrder: "desc" },
                select: { sortOrder: true },
            });
            sortOrder = (maxEvent?.sortOrder ?? 0) + 1;
        }

        const event = await prisma.timelineEvent.create({
            data: {
                seriesId,
                eventTime: data.eventTime,
                title: data.title,
                description: data.description,
                sortOrder,
                episodeId: data.episodeId,
                sceneId: data.sceneId,
                locationId: data.locationId,
                characterIds: data.characterIds
                    ? JSON.stringify(data.characterIds)
                    : null,
                isFlashback: data.isFlashback,
                isFlashforward: data.isFlashforward,
            },
        });

        return successResponse({
            ...event,
            characterIds: data.characterIds || [],
        }, 201);
    } catch (error) {
        return handleApiError(error, "create timeline event");
    }
}
