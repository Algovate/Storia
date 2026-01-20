import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { z } from "zod";
import {
    getRouteParams,
    handleApiError,
    successResponse,
    notFoundResponse,
    noContentResponse,
} from "@/lib/api/utils";
import { resequencePanelOrders } from "@/lib/panels/utils";



const updatePanelSchema = z.object({
    action: z.string().optional(),
    evidenceRefs: z.string().optional().nullable(),
    evidenceNote: z.string().optional().nullable(),
    shotReason: z.string().optional().nullable(),
    charactersOnScreen: z.string().optional().nullable(),
    characterConstraints: z.string().optional().nullable(),
    promptConstraints: z.string().optional().nullable(),
    fxConfig: z.preprocess(
        (val) => (val === "" ? null : val),
        z.string().optional().nullable()
    ),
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
    keyframes: z.preprocess(
        (val) => {
            if (val === null || val === undefined) return null;
            if (typeof val === "string") return val;
            try {
                return JSON.stringify(val);
            } catch {
                return null;
            }
        },
        z.string().optional().nullable()
    ),
    // Sound Design
    soundDesignSpec: z.preprocess(
        (val) => {
            if (val === null || val === undefined) return null;
            if (typeof val === "string") return val;
            try {
                return JSON.stringify(val);
            } catch {
                return null;
            }
        },
        z.string().optional().nullable()
    ),
    // Advanced Video Parameters
    motionPrompt: z.string().optional().nullable(),
    negativePrompt: z.string().optional().nullable(),
    // Timeline Control (PRD 6.2)
    timelineStart: z.number().optional().nullable(),
    subtitleInTime: z.number().optional().nullable(),
    subtitleOutTime: z.number().optional().nullable(),
    // Shot Timeline
    shotTimeline: z.string().optional().nullable(),
    shotTimelineGridImageUrl: z.string().optional().nullable(),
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
                generations: { orderBy: { createdAt: "desc" } },
                selectedImageGeneration: true,
                selectedVideoGeneration: true,
                selectedAiVideoGeneration: true,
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

        // Parse soundDesignSpec/keyframes if present
        const response = { ...panel } as typeof panel & { soundDesignSpec?: unknown; keyframes?: unknown };
        if (panel.soundDesignSpec) {
            try {
                response.soundDesignSpec = JSON.parse(panel.soundDesignSpec);
            } catch {
                // If parsing fails, keep as string
            }
        }
        if (panel.keyframes) {
            try {
                response.keyframes = JSON.parse(panel.keyframes);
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

        await prisma.panel.deleteMany({
            where: { id: panelId, episodeId },
        });

        await resequencePanelOrders(episodeId);

        return noContentResponse();
    } catch (error) {
        return handleApiError(error, "delete panel");
    }
}
