
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generatePanelAudio } from "@/lib/audio/panelAudioService";

const requestSchema = z.object({
    panelId: z.string(),
    trackIds: z.array(z.string()).optional(), // Optional: only generate specific tracks
    forceRegenerate: z.boolean().default(false),
});

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const resolvedParams = await params;
        const episodeId = resolvedParams.id;
        const body = await request.json();
        const { panelId, trackIds, forceRegenerate } = requestSchema.parse(body);

        const result = await generatePanelAudio({
            panelId,
            episodeId,
            trackIds,
            forceRegenerate
        });

        if (!result.success) {
            // Determine status code based on error message or assume 500/404
            // For now, if "Panel not found" -> 404, else 400 or 500
            const status = result.error === "Panel not found" ? 404 :
                result.error?.includes("No speech content") ? 400 : 500;

            return NextResponse.json({
                error: result.error,
                message: result.message
            }, { status });
        }

        return NextResponse.json({
            success: true,
            tracks: result.tracks,
            message: result.message
        });

    } catch (error) {
        console.error("[Audio Generation API] Error:", error);
        return NextResponse.json(
            { error: error instanceof Error ? error.message : "Failed to generate audio" },
            { status: 500 }
        );
    }
}
