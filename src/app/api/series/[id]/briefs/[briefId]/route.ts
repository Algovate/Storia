import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, errorResponse } from "@/lib/api/utils";
import { z } from "zod";
import { requireSeriesOwnership } from "@/lib/auth/utils";

const updateBriefSchema = z.object({
    episodeNumber: z.number().int().min(1).optional(),
    title: z.string().optional().nullable(),
    synopsis: z.string().optional(),
    goal: z.string().optional().nullable(),
    hook: z.string().optional().nullable(),
    cliffhanger: z.string().optional().nullable(),
    plotThreadActions: z.any().optional().nullable(),
    focusCharacters: z.any().optional().nullable(),
    status: z.enum(["draft", "approved", "generated"]).optional(),
});

// PATCH /api/series/[id]/briefs/[briefId] - Update an episode brief
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; briefId: string }> }
) {
    const { id: seriesId, briefId } = await params;
    try {
        // Check ownership
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof NextResponse) return authResult;

        const existingBrief = await prisma.episodeBrief.findUnique({
            where: { id: briefId },
        });

        if (!existingBrief || existingBrief.seriesId !== seriesId) {
            return errorResponse("Brief not found", 404);
        }

        const body = await request.json();
        const data = updateBriefSchema.parse(body);

        const updatedBrief = await prisma.episodeBrief.update({
            where: { id: briefId },
            data: {
                episodeNumber: data.episodeNumber,
                title: data.title,
                synopsis: data.synopsis,
                goal: data.goal,
                hook: data.hook,
                cliffhanger: data.cliffhanger,
                plotThreadActions: data.plotThreadActions ? JSON.stringify(data.plotThreadActions) : undefined,
                focusCharacters: data.focusCharacters ? JSON.stringify(data.focusCharacters) : undefined,
                status: data.status,
            },
        });

        return successResponse(updatedBrief);
    } catch (error) {
        return handleApiError(error, "update episode brief");
    }
}

// DELETE /api/series/[id]/briefs/[briefId] - Delete an episode brief
export async function DELETE(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; briefId: string }> }
) {
    const { id: seriesId, briefId } = await params;
    try {
        // Check ownership
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof NextResponse) return authResult;

        const existingBrief = await prisma.episodeBrief.findUnique({
            where: { id: briefId },
        });

        if (!existingBrief || existingBrief.seriesId !== seriesId) {
            return errorResponse("Brief not found", 404);
        }

        await prisma.episodeBrief.delete({
            where: { id: briefId },
        });

        return successResponse({ success: true });
    } catch (error) {
        return handleApiError(error, "delete episode brief");
    }
}
