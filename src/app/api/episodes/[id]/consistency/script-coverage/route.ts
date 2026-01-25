import { type NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { getEpisodeId, handleApiError, successResponse, notFoundResponse } from "@/lib/api/utils";
import { requireEpisodeOwnership } from "@/lib/auth/utils";
import { analyzeScriptCoverage } from "@/lib/ai/scriptCoverage";

export async function POST(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);

        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof NextResponse) return authResult;

        // Fetch Episode with Panels and Story
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                story: true,
                panels: {
                    select: {
                        id: true,
                        order: true,
                        action: true,
                        dialogue: true,
                        narration: true
                    },
                    orderBy: { order: "asc" }
                }
            }
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }

        if (!episode.story?.rawText) {
            return successResponse({
                missingBeats: [],
                completenessScore: 1.0,
                message: "No script found for this episode."
            });
        }

        const report = await analyzeScriptCoverage(
            episode.story.rawText,
            episode.panels
        );

        return successResponse(report);

    } catch (error) {
        return handleApiError(error, "analyze script coverage");
    }
}
