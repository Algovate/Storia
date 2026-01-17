import { NextRequest } from "next/server";
import { getEpisodeId, handleApiError, successResponse } from "@/lib/api/utils";
import { splitScenes as splitScenesAI } from "@/lib/ai/story/sceneSegmentation";
import type { AnalyzedCharacter } from "@/lib/ai/story/types";

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        await getEpisodeId(params); // Validate episodeId but don't need the value
        const { storyText, characters, beats } = await request.json();

        if (!storyText || typeof storyText !== "string") {
            return successResponse({ error: "故事内容不能为空" }, 400);
        }

        const scenes = await splitScenesAI(storyText, {
            characters: characters as AnalyzedCharacter[],
            scriptBeats: beats,
        });

        return successResponse({ scenes });
    } catch (error) {
        return handleApiError(error, "split scenes");
    }
}
