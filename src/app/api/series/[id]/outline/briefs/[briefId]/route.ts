import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { requireSeriesOwnership } from "@/lib/auth/utils";
import { handleApiError, successResponse, notFoundResponse } from "@/lib/api/utils";

// GET /api/series/[id]/outline/briefs/[briefId] - Get single episode brief
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; briefId: string }> }
) {
    try {
        const { id: seriesId, briefId } = await params;

        // Check ownership
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof NextResponse) return authResult;

        const brief = await prisma.episodeBrief.findUnique({
            where: { id: briefId },
        });

        if (!brief) {
            return NextResponse.json(
                { error: "Episode brief not found" },
                { status: 404 }
            );
        }

        return NextResponse.json(brief);
    } catch (error) {
        console.error("Error fetching episode brief:", error);
        return NextResponse.json(
            { error: "Failed to fetch episode brief" },
            { status: 500 }
        );
    }
}

// PATCH /api/series/[id]/outline/briefs/[briefId] - Update episode brief
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; briefId: string }> }
) {
    try {
        const { id: seriesId, briefId } = await params;

        // Check ownership
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof NextResponse) return authResult;

        const body = await request.json();

        const existing = await prisma.episodeBrief.findUnique({
            where: { id: briefId },
        });

        if (!existing) {
            return NextResponse.json(
                { error: "Episode brief not found" },
                { status: 404 }
            );
        }

        const {
            episodeNumber,
            title,
            synopsis,
            goal,
            hook,
            cliffhanger,
            plotThreadActions,
            focusCharacters,
            status,
            episodeId,
        } = body;

        const brief = await prisma.episodeBrief.update({
            where: { id: briefId },
            data: {
                ...(episodeNumber !== undefined && { episodeNumber }),
                ...(title !== undefined && { title }),
                ...(synopsis !== undefined && { synopsis }),
                ...(goal !== undefined && { goal }),
                ...(hook !== undefined && { hook }),
                ...(cliffhanger !== undefined && { cliffhanger }),
                ...(plotThreadActions !== undefined && {
                    plotThreadActions: plotThreadActions ? JSON.stringify(plotThreadActions) : null
                }),
                ...(focusCharacters !== undefined && {
                    focusCharacters: focusCharacters ? JSON.stringify(focusCharacters) : null
                }),
                ...(status !== undefined && { status }),
                ...(episodeId !== undefined && { episodeId }),
            },
        });

        return NextResponse.json(brief);
    } catch (error) {
        console.error("Error updating episode brief:", error);
        return NextResponse.json(
            { error: "Failed to update episode brief" },
            { status: 500 }
        );
    }
}

// DELETE /api/series/[id]/outline/briefs/[briefId] - Delete episode brief
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; briefId: string }> }
) {
    try {
        const { id: seriesId, briefId } = await params;

        // Check ownership
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof NextResponse) return authResult;

        const existing = await prisma.episodeBrief.findUnique({
            where: { id: briefId },
        });

        if (!existing) {
            return NextResponse.json(
                { error: "Episode brief not found" },
                { status: 404 }
            );
        }

        await prisma.episodeBrief.delete({
            where: { id: briefId },
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error("Error deleting episode brief:", error);
        return NextResponse.json(
            { error: "Failed to delete episode brief" },
            { status: 500 }
        );
    }
}
