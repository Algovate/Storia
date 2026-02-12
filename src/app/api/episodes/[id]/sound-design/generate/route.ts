import { NextRequest, NextResponse } from "next/server";
import { isAudioEnabled } from "@/lib/config/server";
import { generateBatchFromEpisode } from "@/lib/audio/sunoSoundDesignGenerator";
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
            return NextResponse.json(
                { error: "Audio service disabled" },
                { status: 403 }
            );
        }

        const resolvedParams = await params;
        const episodeId = resolvedParams.id;
        const body = await request.json();
        const { panelId, generateBGM } = requestSchema.parse(body);

        // TODO: Get API Key securely
        const apiKey = process.env.SUNO_API_KEY || "";
        if (!apiKey) {
            return NextResponse.json(
                { error: "Suno API Key not configured" },
                { status: 500 }
            );
        }

        const result = await generateBatchFromEpisode(
            episodeId,
            apiKey,
            {
                generateBGM,
                panelIds: panelId ? [panelId] : undefined,
            }
        );

        return NextResponse.json({
            success: true,
            data: result,
        });

    } catch (error) {
        console.error("[Sound Design API] Error:", error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : "Failed to generate sound design" },
            { status: 500 }
        );
    }
}
