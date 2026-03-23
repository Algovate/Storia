import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { getEpisodeId, handleApiError, successResponse, notFoundResponse } from "@/lib/api/utils";
import { requireEpisodeOwnership } from "@/lib/auth/utils";
import { z } from "zod";

const updateStorySchema = z.object({
    rawText: z.string(),
    storySummary: z.string().optional(),
});

export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);

        // Check ownership
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof NextResponse) return authResult;

        const body = await request.json();
        const { rawText, storySummary } = updateStorySchema.parse(body);

        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: { story: true },
        });

        if (!episode) return notFoundResponse("Episode");

        let story;
        if (episode.story) {
            story = await prisma.story.update({
                where: { id: episode.story.id },
                data: {
                    rawText,
                    ...(storySummary && { storySummary })
                },
            });
        } else {
            story = await prisma.story.create({
                data: {
                    episodeId,
                    rawText,
                    storySummary,
                },
            });
        }

        return successResponse(story);
    } catch (error) {
        return handleApiError(error, "update story");
    }
}
