import { NextRequest, NextResponse } from "next/server";
import { isAudioEnabled, getEnv } from "@/lib/config/server";
import { generateBatchFromEpisode } from "@/lib/audio/sunoSoundDesignGenerator";
import { handleApiError, successResponse, getEpisodeId } from "@/lib/api/utils";
import { requireEpisodeOwnership } from "@/lib/auth/utils";
import { z } from "zod";

const requestSchema = z.object({
    panelId: z.string().optional(),
    generateBGM: z.boolean().default(true),
});

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        // Check if audio features are enabled
        const audioEnabled = await isAudioEnabled();
        if (!audioEnabled) {
            return successResponse({ error: "Audio service disabled" }, 403);
        }

        const episodeId = await getEpisodeId(params);
        
        // Check ownership
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof NextResponse) return authResult;

        const body = await request.json();
        const { panelId, generateBGM } = requestSchema.parse(body);

        // Get API Key securely
        const apiKey = getEnv("SUNO_API_KEY") || "";
        if (!apiKey) {
            return successResponse({ error: "Suno API Key not configured" }, 500);
        }

        const result = await generateBatchFromEpisode(
            episodeId,
            apiKey,
            {
                generateBGM,
                panelIds: panelId ? [panelId] : undefined,
            }
        );

        return successResponse(result);

    } catch (error) {
        return handleApiError(error, "generate sound design");
    }
}
