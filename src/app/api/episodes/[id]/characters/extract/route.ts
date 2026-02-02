import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import {
    getEpisodeId,
    handleApiError,
    successResponse,
    notFoundResponse,
} from "@/lib/api/utils";
import { StoryService } from "@/lib/episode/services/storyService";

// POST /api/episodes/[id]/characters/extract - Extract characters from story safely
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);

        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: { story: true },
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }

        if (!episode.story?.rawText) {
            return successResponse({ error: "请先保存剧本正文再进行提取" }, 400);
        }

        const { characterHints } = (await request.json().catch(() => ({}))) || {};

        // Run character extraction supplementation
        const result = await StoryService.supplementCharacters(
            episodeId,
            undefined,
            Array.isArray(characterHints) ? characterHints : undefined
        );

        return successResponse({
            message: `成功提取并同步了 ${result.count} 个角色`,
            characters: result.characters,
            count: result.count,
        });

    } catch (error) {
        return handleApiError(error, "extract characters supplementary");
    }
}
