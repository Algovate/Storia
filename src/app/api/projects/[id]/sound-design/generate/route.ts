import { NextRequest } from "next/server";
import { getProjectId, handleApiError, successResponse, badRequestResponse, notFoundResponse } from "@/lib/apiUtils";
import { generateFromSoundDesignSpec, generateBatchFromProject } from "@/lib/sunoSoundDesignGenerator";
import prisma from "@/lib/db";
import { Panel, Scene, Project } from "@prisma/client";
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
            project: {
                select: {
                    imageStyle: true,
                    comicMode: true,
                },
            },
        },
    });
}

// POST /api/projects/[id]/sound-design/generate
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const projectId = await getProjectId(params);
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

            // Check if panel belongs to this project
            if (panel.projectId !== projectId) {
                return badRequestResponse("Panel does not belong to this project");
            }

            const result = await generateFromSoundDesignSpec(
                panel as Panel & { scene?: Scene | null; project: Project },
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

        // Otherwise, generate for all panels in the project (or filtered list)
        const result = await generateBatchFromProject(projectId, apiKey, {
            generateBGM,
            generateSFX,
            panelIds,
        });

        return successResponse({
            tasks: result.tasks,
            bgmCount: result.bgmCount,
            sfxCount: result.sfxCount,
            message: `Generated ${result.bgmCount} BGM and ${result.sfxCount} SFX tasks for project`,
        });

    } catch (error) {
        return handleApiError(error, "generate sound design");
    }
}

