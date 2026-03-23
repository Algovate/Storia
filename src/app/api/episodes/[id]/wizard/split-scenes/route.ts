import { NextRequest, NextResponse } from "next/server";
import { getEpisodeId, handleApiError, successResponse } from "@/lib/api/utils";
import { splitScenes as splitScenesAI } from "@/lib/ai/story/sceneSegmentation";
import type { AnalyzedCharacter } from "@/lib/ai/story/types";
import { getEpisodeSceneConfig, buildSplitScenesOptions } from "@/lib/ai/story/sceneSegmentationUtils";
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

        const { storyText, characters } = await request.json();

        if (!storyText || typeof storyText !== "string") {
            return successResponse({ error: "故事内容不能为空" }, 400);
        }

        // Fetch episode configuration (consistent with CLI parse command)
        const config = await getEpisodeSceneConfig(episodeId);

        // Build options using shared utility (ensures consistency)
        const options = buildSplitScenesOptions(
            config,
            characters as AnalyzedCharacter[]
        );

        const result = await splitScenesAI(storyText, options);

        return successResponse({ 
            scenes: result.scenes,
            storySummary: result.storySummary 
        });
    } catch (error) {
        if (error instanceof Error && error.message === "Episode not found") {
            return successResponse({ error: "Episode not found" }, 404);
        }
        return handleApiError(error, "split scenes");
    }
}
