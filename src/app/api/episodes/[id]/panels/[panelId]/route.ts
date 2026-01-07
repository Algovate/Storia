import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { z } from "zod";
import {
    getRouteParams,
    handleApiError,
    successResponse,
    notFoundResponse,
    noContentResponse,
} from "@/lib/apiUtils";
import { resequencePanelOrders } from "@/lib/panels/utils";
import { handleChainOnPanelDelete } from "@/lib/panels/chainUtils";



const updatePanelSchema = z.object({
    action: z.string().optional(),
    evidenceRefs: z.string().optional().nullable(),
    evidenceNote: z.string().optional().nullable(),
    shotReason: z.string().optional().nullable(),
    charactersOnScreen: z.string().optional().nullable(),
    characterConstraints: z.string().optional().nullable(),
    promptConstraints: z.string().optional().nullable(),
    emotion: z.preprocess(
        (val) => (val === "" ? null : val),
        z.string().optional().nullable()
    ),
    cameraType: z.preprocess(
        (val) => (val === "" ? null : val),
        z.string().optional().nullable()
    ),
    cameraAngle: z.preprocess(
        (val) => (val === "" ? null : val),
        z.string().optional().nullable()
    ),
    rhythmTag: z.preprocess(
        (val) => (val === "" ? null : val),
        z.string().optional().nullable()
    ),
    dialogue: z.string().optional().nullable(),
    order: z.number().optional(),
    imageUrl: z.string().optional().nullable(),
    // Video config fields
    videoDuration: z.number().optional().nullable(),
    targetVideoDuration: z.number().optional().nullable(),
    durationLocked: z.boolean().optional(),
    cameraMotion: z.string().optional().nullable(),
    transitionType: z.string().optional().nullable(),
    bgmMood: z.string().optional().nullable(),
    endImageUrl: z.string().optional().nullable(),
    // Sound Design
    soundDesignSpec: z.string().optional().nullable(),
    // Timeline Control (PRD 6.2)
    timelineStart: z.number().optional().nullable(),
    subtitleInTime: z.number().optional().nullable(),
    subtitleOutTime: z.number().optional().nullable(),
});

// GET /api/episodes/[id]/panels/[panelId] - Get panel details
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: episodeId, panelId } = await getRouteParams(params);

        const panel = await prisma.panel.findFirst({
            where: { id: panelId, episodeId },
            include: {
                scene: true,
                generations: { orderBy: { attemptNumber: "desc" } },
                episode: {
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

// PATCH /api/episodes/[id]/panels/[panelId] - Update panel
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: episodeId, panelId } = await getRouteParams(params);
        const body = await request.json();

        const validatedData = updatePanelSchema.parse(body);

        const result = await prisma.panel.updateMany({
            where: { id: panelId, episodeId },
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

// DELETE /api/episodes/[id]/panels/[panelId] - Delete panel
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: episodeId, panelId } = await getRouteParams(params);

        // Handle chain cascade before deletion (re-link subsequent panels)
        await handleChainOnPanelDelete(panelId);

        await prisma.panel.deleteMany({
            where: { id: panelId, episodeId },
        });

        await resequencePanelOrders(episodeId);

        return noContentResponse();
    } catch (error) {
        return handleApiError(error, "delete panel");
    }
}
