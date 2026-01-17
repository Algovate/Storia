import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, notFoundResponse } from "@/lib/api/utils";
import { z } from "zod";

const createElementSchema = z.object({
    elementType: z.enum(["plot_device", "revelation", "location_event", "dialogue_pattern", "character_action"]),
    description: z.string().min(1).max(500),
    firstUsedIn: z.string().min(1),
    notes: z.string().max(1000).optional().nullable(),
});

// GET /api/series/[id]/used-elements - Get all used elements
export async function GET(
    request: NextRequest,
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

        // Get filter from query params
        const url = new URL(request.url);
        const elementType = url.searchParams.get("type");

        const elements = await prisma.usedElement.findMany({
            where: {
                seriesId,
                ...(elementType ? { elementType } : {}),
            },
            orderBy: [
                { usageCount: "desc" },
                { createdAt: "desc" },
            ],
        });

        // Parse JSON fields and enrich with episode info
        const episodeIds = [...new Set(elements.map(e => e.firstUsedIn))];
        const episodes = await prisma.episode.findMany({
            where: { id: { in: episodeIds } },
            select: { id: true, name: true, episodeNumber: true },
        });
        const episodeMap = new Map(episodes.map(p => [p.id, p]));

        const enrichedElements = elements.map(element => ({
            ...element,
            variations: element.variations ? JSON.parse(element.variations) : [],
            firstUsedInEpisode: episodeMap.get(element.firstUsedIn) || null,
        }));

        return successResponse(enrichedElements);
    } catch (error) {
        return handleApiError(error, "fetch used elements");
    }
}

// POST /api/series/[id]/used-elements - Create a new used element
export async function POST(
    request: NextRequest,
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

        const body = await request.json();
        const data = createElementSchema.parse(body);

        // Check for similar existing elements (basic duplicate detection)
        const existing = await prisma.usedElement.findFirst({
            where: {
                seriesId,
                elementType: data.elementType,
                description: {
                    contains: data.description.substring(0, 50),
                },
            },
        });

        if (existing) {
            // Increment usage count instead of creating duplicate
            const updated = await prisma.usedElement.update({
                where: { id: existing.id },
                data: {
                    usageCount: { increment: 1 },
                    variations: existing.variations
                        ? JSON.stringify([
                            ...JSON.parse(existing.variations),
                            { episodeId: data.firstUsedIn, howVaried: "reuse" }
                        ])
                        : JSON.stringify([{ episodeId: data.firstUsedIn, howVaried: "reuse" }]),
                },
            });
            return successResponse({
                ...updated,
                variations: updated.variations ? JSON.parse(updated.variations) : [],
                isDuplicate: true,
            });
        }

        const element = await prisma.usedElement.create({
            data: {
                seriesId,
                elementType: data.elementType,
                description: data.description,
                firstUsedIn: data.firstUsedIn,
                usageCount: 1,
            },
        });

        return successResponse({
            ...element,
            variations: [],
            isDuplicate: false,
        }, 201);
    } catch (error) {
        return handleApiError(error, "create used element");
    }
}
