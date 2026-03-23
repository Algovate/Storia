import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, notFoundResponse, noContentResponse } from "@/lib/api/utils";
import { z } from "zod";
import { requireSeriesOwnership } from "@/lib/auth/utils";

const updateEventSchema = z.object({
    eventTime: z.string().min(1).max(100).optional(),
    title: z.string().min(1).max(200).optional(),
    description: z.string().max(2000).optional().nullable(),
    sortOrder: z.number().int().optional(),
    episodeId: z.string().optional().nullable(),
    sceneId: z.string().optional().nullable(),
    locationId: z.string().optional().nullable(),
    characterIds: z.array(z.string()).optional().nullable(),
    isFlashback: z.boolean().optional(),
    isFlashforward: z.boolean().optional(),
});

// GET /api/series/[id]/timeline/[eventId] - Get single event
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; eventId: string }> }
) {
    const { id: seriesId, eventId } = await params;
    try {
        // Check ownership
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof NextResponse) return authResult;

        const event = await prisma.timelineEvent.findFirst({
            where: { id: eventId, seriesId },
        });

        if (!event) {
            return notFoundResponse("TimelineEvent");
        }

        return successResponse({
            ...event,
            characterIds: event.characterIds ? JSON.parse(event.characterIds) : [],
        });
    } catch (error) {
        return handleApiError(error, "fetch timeline event");
    }
}

// PATCH /api/series/[id]/timeline/[eventId] - Update event
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; eventId: string }> }
) {
    const { id: seriesId, eventId } = await params;
    try {
        // Check ownership
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof NextResponse) return authResult;

        const existing = await prisma.timelineEvent.findFirst({
            where: { id: eventId, seriesId },
        });

        if (!existing) {
            return notFoundResponse("TimelineEvent");
        }

        const body = await request.json();
        const data = updateEventSchema.parse(body);

        const updated = await prisma.timelineEvent.update({
            where: { id: eventId },
            data: {
                eventTime: data.eventTime,
                title: data.title,
                description: data.description,
                sortOrder: data.sortOrder,
                episodeId: data.episodeId,
                sceneId: data.sceneId,
                locationId: data.locationId,
                characterIds: data.characterIds !== undefined
                    ? (data.characterIds ? JSON.stringify(data.characterIds) : null)
                    : undefined,
                isFlashback: data.isFlashback,
                isFlashforward: data.isFlashforward,
            },
        });

        return successResponse({
            ...updated,
            characterIds: updated.characterIds ? JSON.parse(updated.characterIds) : [],
        });
    } catch (error) {
        return handleApiError(error, "update timeline event");
    }
}

// DELETE /api/series/[id]/timeline/[eventId] - Delete event
export async function DELETE(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; eventId: string }> }
) {
    const { id: seriesId, eventId } = await params;
    try {
        // Check ownership
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof NextResponse) return authResult;

        const existing = await prisma.timelineEvent.findFirst({
            where: { id: eventId, seriesId },
        });

        if (!existing) {
            return notFoundResponse("TimelineEvent");
        }

        await prisma.timelineEvent.delete({ where: { id: eventId } });
        return noContentResponse();
    } catch (error) {
        return handleApiError(error, "delete timeline event");
    }
}
