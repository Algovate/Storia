import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";

// GET /api/series/[id]/outline/briefs - List all episode briefs
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;

        // Get outline first
        const outline = await prisma.seriesOutline.findUnique({
            where: { seriesId: id },
        });

        if (!outline) {
            return NextResponse.json([]);
        }

        const briefs = await prisma.episodeBrief.findMany({
            where: { outlineId: outline.id },
            orderBy: { episodeNumber: "asc" },
        });

        return NextResponse.json(briefs);
    } catch (error) {
        console.error("Error fetching episode briefs:", error);
        return NextResponse.json(
            { error: "Failed to fetch episode briefs" },
            { status: 500 }
        );
    }
}

// POST /api/series/[id]/outline/briefs - Create episode brief
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const body = await request.json();

        // Get or create outline
        const outline = await prisma.seriesOutline.findFirst({
            where: { seriesId: id },
        });

        if (!outline) {
            return NextResponse.json(
                { error: "Series outline must be created first" },
                { status: 400 }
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
        } = body;

        if (!synopsis) {
            return NextResponse.json(
                { error: "Synopsis is required" },
                { status: 400 }
            );
        }

        // Calculate episode number if not provided
        const episodeNum = episodeNumber ?? (await prisma.episodeBrief.count({
            where: { outlineId: outline.id },
        })) + 1;

        const brief = await prisma.episodeBrief.create({
            data: {
                seriesId: id,
                outlineId: outline.id,
                episodeNumber: episodeNum,
                title,
                synopsis,
                goal,
                hook,
                cliffhanger,
                plotThreadActions: plotThreadActions ? JSON.stringify(plotThreadActions) : null,
                focusCharacters: focusCharacters ? JSON.stringify(focusCharacters) : null,
                status: status ?? "draft",
            },
        });

        return NextResponse.json(brief, { status: 201 });
    } catch (error) {
        console.error("Error creating episode brief:", error);
        return NextResponse.json(
            { error: "Failed to create episode brief" },
            { status: 500 }
        );
    }
}
