import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";

// GET /api/series/[id]/outline - Get series outline
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;

        const outline = await prisma.seriesOutline.findUnique({
            where: { seriesId: id },
            include: {
                episodeBriefs: {
                    orderBy: { episodeNumber: "asc" },
                },
            },
        });

        // Return null if no outline exists yet
        if (!outline) {
            return NextResponse.json(null);
        }

        return NextResponse.json(outline);
    } catch (error) {
        console.error("Error fetching series outline:", error);
        return NextResponse.json(
            { error: "Failed to fetch series outline" },
            { status: 500 }
        );
    }
}

// PUT /api/series/[id]/outline - Create or update series outline
export async function PUT(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const body = await request.json();

        // Verify series exists
        const series = await prisma.series.findUnique({
            where: { id },
        });

        if (!series) {
            return NextResponse.json(
                { error: "Series not found" },
                { status: 404 }
            );
        }

        const {
            logline,
            genre,
            targetLength,
            rawOutline,
            parsedArcs,
        } = body;

        if (!logline) {
            return NextResponse.json(
                { error: "Logline is required" },
                { status: 400 }
            );
        }

        // Upsert: create if not exists, update if exists
        const outline = await prisma.seriesOutline.upsert({
            where: { seriesId: id },
            create: {
                seriesId: id,
                logline,
                genre,
                targetLength,
                rawOutline,
                parsedArcs: parsedArcs ? JSON.stringify(parsedArcs) : null,
            },
            update: {
                logline,
                genre,
                targetLength,
                rawOutline,
                parsedArcs: parsedArcs ? JSON.stringify(parsedArcs) : null,
            },
            include: {
                episodeBriefs: {
                    orderBy: { episodeNumber: "asc" },
                },
            },
        });

        return NextResponse.json(outline);
    } catch (error) {
        console.error("Error saving series outline:", error);
        return NextResponse.json(
            { error: "Failed to save series outline" },
            { status: 500 }
        );
    }
}
