import { NextRequest, NextResponse } from "next/server";
import { getEpisodeId, handleApiError, successResponse } from "@/lib/api/utils";
import { analyzeCharacters as analyzeChars } from "@/lib/ai/story/resourceExtraction";
import prisma from "@/lib/infra/db";
import { requireEpisodeOwnership } from "@/lib/auth/utils";

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);

        // Check ownership
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof NextResponse) return authResult;

        const { storyText, characterHints } = await request.json();

        if (!storyText || typeof storyText !== "string" || storyText.length < 10) {
            return successResponse({ error: "故事内容至少需要10个字符" }, 400);
        }

        // Fetch series context if episode belongs to a series
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                series: {
                    include: {
                        characters: {
                            include: {
                                forms: {
                                    orderBy: { order: 'asc' }
                                }
                            }
                        },
                        locations: true,
                        items: true,
                    },
                },
            },
        });

        const seriesContext = episode?.series
            ? {
                characters: episode.series.characters.map((c) => ({
                    name: c.name,
                    description: c.description,
                    appearance: c.appearance || "",
                    forms: c.forms?.map(f => ({
                        name: f.name,
                        description: f.description,
                        appearance: f.appearance,
                        clothing: f.clothing,
                        colors: f.colors,
                        isDefault: f.isDefault
                    }))
                })),
                locations: episode.series.locations.map((l) => ({
                    name: l.name,
                    description: l.description,
                    setting: l.setting,
                })),
                items: episode.series.items.map((i) => ({
                    name: i.name,
                    description: i.description,
                    type: i.category,
                })),
            }
            : undefined;

        const characters = await analyzeChars(storyText, {
            seriesContext,
            characterHints: Array.isArray(characterHints) ? characterHints : undefined
        });

        return successResponse({ characters });
    } catch (error) {
        return handleApiError(error, "analyze characters");
    }
}
