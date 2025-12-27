import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { CAMERA_TYPES, EMOTIONS } from "@/lib/constants";
import { z } from "zod";
import {
    getRouteParams,
    handleApiError,
    successResponse,
    notFoundResponse,
    noContentResponse,
} from "@/lib/apiUtils";

const cameraTypeValues = CAMERA_TYPES.map((type) => type.value);
const emotionValues = EMOTIONS.map((emotion) => emotion.value);

const updatePanelSchema = z.object({
    action: z.string().optional(),
    emotion: z.enum(emotionValues as [string, ...string[]]).optional(),
    cameraType: z.enum(cameraTypeValues as [string, ...string[]]).optional(),
    cameraAngle: z.enum(["eye-level", "high-angle", "low-angle", "dutch", "bird-eye", "worm-eye"]).optional().nullable(),
    rhythmTag: z.enum(["slow", "normal", "fast", "dramatic", "pause"]).optional().nullable(),
    dialogue: z.string().optional(),
    order: z.number().optional(),
    // Video config fields
    videoDuration: z.number().optional(),
    cameraMotion: z.string().optional(),
    transitionType: z.string().optional(),
    bgmMood: z.string().optional(),
    // Sound Design
    soundDesignSpec: z.string().optional().nullable(),
    // Timeline Control (PRD 6.2)
    timelineStart: z.number().optional().nullable(),
    subtitleInTime: z.number().optional().nullable(),
    subtitleOutTime: z.number().optional().nullable(),
});

// GET /api/projects/[id]/panels/[panelId] - Get panel details
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: projectId, panelId } = await getRouteParams(params);

        const panel = await prisma.panel.findFirst({
            where: { id: panelId, projectId },
            include: {
                scene: true,
                generations: { orderBy: { attemptNumber: "desc" } },
                project: {
                    include: {
                        characters: true,
                    },
                },
            },
        });

        if (!panel) {
            return notFoundResponse("Panel");
        }

        // Parse soundDesignSpec if present
        const response = { ...panel } as typeof panel & { soundDesignSpec?: unknown };
        if (panel.soundDesignSpec) {
            try {
                response.soundDesignSpec = JSON.parse(panel.soundDesignSpec);
            } catch {
                // If parsing fails, keep as string
            }
        }

        return successResponse(response);
    } catch (error) {
        return handleApiError(error, "fetch panel");
    }
}

// PATCH /api/projects/[id]/panels/[panelId] - Update panel
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: projectId, panelId } = await getRouteParams(params);
        const body = await request.json();
        const validatedData = updatePanelSchema.parse(body);

        const result = await prisma.panel.updateMany({
            where: { id: panelId, projectId },
            data: validatedData,
        });

        if (result.count === 0) {
            return notFoundResponse("Panel");
        }

        const updatedPanel = await prisma.panel.findUnique({
            where: { id: panelId },
        });

        return successResponse(updatedPanel!);
    } catch (error) {
        return handleApiError(error, "update panel");
    }
}

// DELETE /api/projects/[id]/panels/[panelId] - Delete panel
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: projectId, panelId } = await getRouteParams(params);

        await prisma.panel.deleteMany({
            where: { id: panelId, projectId },
        });

        return noContentResponse();
    } catch (error) {
        return handleApiError(error, "delete panel");
    }
}
