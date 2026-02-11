import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, errorResponse } from "@/lib/api/utils";
import { z } from "zod";

const createBriefSchema = z.object({
    outlineId: z.string().min(1, "Outline ID is required"),
    episodeNumber: z.number().int().min(1),
    title: z.string().optional().nullable(),
    synopsis: z.string().min(1, "Synopsis is required"),
    goal: z.string().optional().nullable(),
    hook: z.string().optional().nullable(),
    cliffhanger: z.string().optional().nullable(),
    plotThreadActions: z.any().optional().nullable(),
    focusCharacters: z.any().optional().nullable(),
    status: z.enum(["draft", "approved", "generated"]).default("draft"),
});

// GET /api/series/[id]/briefs - List all episode briefs
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: seriesId } = await params;
    try {
        const briefs = await prisma.episodeBrief.findMany({
            where: { seriesId },
            orderBy: { episodeNumber: "asc" },
        });

        // Fetch linked episodes info
        const episodeIds = briefs
            .map(b => b.episodeId)
            .filter((id): id is string => !!id);

        const episodes = episodeIds.length > 0
            ? await prisma.episode.findMany({
                where: { id: { in: episodeIds } },
                select: { id: true, status: true, thumbnailUrl: true }
            })
            : [];

        const episodeMap = new Map(episodes.map(e => [e.id, e]));

        const briefsWithEpisode = briefs.map(brief => ({
            ...brief,
            linkedEpisode: brief.episodeId ? episodeMap.get(brief.episodeId) || null : null
        }));

        return successResponse(briefsWithEpisode);
    } catch (error) {
        return handleApiError(error, "fetch episode briefs");
    }
}

// POST /api/series/[id]/briefs - Create a new episode brief
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: seriesId } = await params;
    try {
        const body = await request.json();

        // If it's an array, handle bulk creation
        if (Array.isArray(body)) {
            // For simplicity, we loop or use createMany if database supports it (SQLite does)
            // But validatio is needed. Let's assume single creation for now or loop.
            // If user wants to generate multiple briefs at once from AI, bulk is useful.
            // Let's implement single creation first.
            // Wait, the plan said "Create/Update episode briefs" which might imply bulk.
            // Let's stick to single creation unless bulk is explicitly needed.
        }

        const data = createBriefSchema.parse(body);

        // Verify outline exists and matches series
        const outline = await prisma.seriesOutline.findUnique({
            where: { id: data.outlineId },
        });

        if (!outline || outline.seriesId !== seriesId) {
            return errorResponse("Invalid outline ID for this series", 400);
        }

        const brief = await prisma.episodeBrief.create({
            data: {
                seriesId,
                outlineId: data.outlineId,
                episodeNumber: data.episodeNumber,
                title: data.title,
                synopsis: data.synopsis,
                goal: data.goal,
                hook: data.hook,
                cliffhanger: data.cliffhanger,
                plotThreadActions: data.plotThreadActions ? JSON.stringify(data.plotThreadActions) : null,
                focusCharacters: data.focusCharacters ? JSON.stringify(data.focusCharacters) : null,
                status: data.status,
            },
        });

        return successResponse(brief, 201);
    } catch (error) {
        return handleApiError(error, "create episode brief");
    }
}
