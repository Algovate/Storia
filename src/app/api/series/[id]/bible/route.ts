import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";

// GET /api/series/[id]/bible - Get series bible
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;

        const bible = await prisma.seriesBible.findUnique({
            where: { seriesId: id },
        });

        // Return empty object structure if no bible exists yet
        if (!bible) {
            return NextResponse.json({
                seriesId: id,
                worldSetting: null,
                timePeriod: null,
                geography: null,
                socialRules: null,
                magicSystem: null,
                centralTheme: null,
                thematicMotifs: null,
                narrativeRules: null,
                toneSpectrum: null,
            });
        }

        return NextResponse.json(bible);
    } catch (error) {
        console.error("Error fetching series bible:", error);
        return NextResponse.json(
            { error: "Failed to fetch series bible" },
            { status: 500 }
        );
    }
}

// PUT /api/series/[id]/bible - Create or update series bible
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
            worldSetting,
            timePeriod,
            geography,
            socialRules,
            magicSystem,
            centralTheme,
            thematicMotifs,
            narrativeRules,
            toneSpectrum,
        } = body;

        // Upsert: create if not exists, update if exists
        const bible = await prisma.seriesBible.upsert({
            where: { seriesId: id },
            create: {
                seriesId: id,
                worldSetting,
                timePeriod,
                geography,
                socialRules,
                magicSystem,
                centralTheme,
                thematicMotifs: thematicMotifs ? JSON.stringify(thematicMotifs) : null,
                narrativeRules: narrativeRules ? JSON.stringify(narrativeRules) : null,
                toneSpectrum: toneSpectrum ? JSON.stringify(toneSpectrum) : null,
            },
            update: {
                worldSetting,
                timePeriod,
                geography,
                socialRules,
                magicSystem,
                centralTheme,
                thematicMotifs: thematicMotifs ? JSON.stringify(thematicMotifs) : null,
                narrativeRules: narrativeRules ? JSON.stringify(narrativeRules) : null,
                toneSpectrum: toneSpectrum ? JSON.stringify(toneSpectrum) : null,
            },
        });

        return NextResponse.json(bible);
    } catch (error) {
        console.error("Error saving series bible:", error);
        return NextResponse.json(
            { error: "Failed to save series bible" },
            { status: 500 }
        );
    }
}
