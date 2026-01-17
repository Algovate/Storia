import { NextRequest } from "next/server";
import { getRouteParams, handleApiError, successResponse, badRequestResponse, notFoundResponse } from "@/lib/api/utils";
import { generateFromSoundDesignSpec, generateBatchFromEpisode } from "@/lib/audio/sunoSoundDesignGenerator";
import prisma from "@/lib/infra/db";
import { Panel, Scene, Episode } from "@prisma/client";
import { z } from "zod";

const generateSoundDesignSchema = z.object({
    panelId: z.string().optional(),
    panelIds: z.array(z.string()).optional(), // Support batch selection
    generateBGM: z.boolean().optional().default(true),
    generateSFX: z.boolean().optional().default(true), // SFX generation as fallback when library doesn't have the sound effect
});

// Helper: Fetch panel with required relations for sound design generation
async function fetchPanelForSoundDesign(panelId: string) {
    return await prisma.panel.findUnique({
        where: { id: panelId },
        include: {
            scene: {
                select: {
                    mood: true,
                },
            },
            episode: true,
        },
    });
}

// POST /api/episodes/[id]/sound-design/generate
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: episodeId } = await getRouteParams(params);
        const body = await request.json();
        const { panelId, panelIds, generateBGM, generateSFX } = generateSoundDesignSchema.parse(body);

        const apiKey = process.env.SUNO_API_KEY;
        if (!apiKey) {
            return badRequestResponse("Suno API key not configured");
        }

        // If panelId is provided, generate for that panel only
        if (panelId) {
            const panel = await fetchPanelForSoundDesign(panelId);

            if (!panel) {
                return notFoundResponse("Panel");
            }

            // Check if panel belongs to this episode
            if (panel.episodeId !== episodeId) {
                return badRequestResponse("Panel does not belong to this episode");
            }

            const result = await generateFromSoundDesignSpec(
                panel as Panel & { scene?: Scene | null; episode: Episode },
                panel.soundDesignSpec,
                apiKey
            );

            return successResponse({
                tasks: result.tasks,
                bgmCount: result.bgmCount,
                sfxCount: result.sfxCount,
                message: `Generated ${result.bgmCount} BGM and ${result.sfxCount} SFX tasks`,
            });
        }

        // Otherwise, generate for all panels in the episode (or filtered list)
        const result = await generateBatchFromEpisode(episodeId, apiKey, {
            generateBGM,
            generateSFX,
            panelIds,
        });

        return successResponse({
            tasks: result.tasks,
            bgmCount: result.bgmCount,
            sfxCount: result.sfxCount,
            message: `Generated ${result.bgmCount} BGM and ${result.sfxCount} SFX tasks for episode`,
        });

    } catch (error) {
        return handleApiError(error, "generate sound design");
    }
}
