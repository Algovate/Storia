import { NextRequest } from "next/server";
import { getEpisodeId, handleApiError, successResponse } from "@/lib/api/utils";
import { generateScript } from "@/lib/ai/scriptGenerator";

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);
        const { storyText } = await request.json();

        if (!storyText || typeof storyText !== "string") {
            return successResponse({ error: "故事内容不能为空" }, 400);
        }

        const result = await generateScript(storyText, {
            detailLevel: "medium",
            enhanced: false,
            episodeId,
        });

        // generateScript returns ScriptResult or EnhancedScriptResult
        const beats = "beats" in result ? result.beats : [];

        return successResponse({ beats });
    } catch (error) {
        return handleApiError(error, "generate beats");
    }
}
