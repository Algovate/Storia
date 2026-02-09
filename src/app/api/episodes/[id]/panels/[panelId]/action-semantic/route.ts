import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { z } from "zod";
import {
    getRouteParams,
    handleApiError,
    successResponse,
    notFoundResponse,
    badRequestResponse,
} from "@/lib/api/utils";
import { AsyncTaskType } from "@prisma/client";
import { isActionComicStyle } from "@/lib/style/profiles";
import { requireEpisodeOwnership } from "@/lib/auth/utils";

const updateActionSemanticSchema = z.object({
    action: z.string().optional(),
});

// GET /api/episodes/[id]/panels/[panelId]/action-semantic
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: episodeId, panelId } = await getRouteParams(params);
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof Response) return authResult;

        const panel = await prisma.panel.findUnique({
            where: { id: panelId },
            include: {
                episode: {
                    select: {
                        id: true,
                        representationType: true,
                        stylePreset: true,
                    }
                }
            },
        });

        if (!panel || panel.episodeId !== episodeId) {
            return notFoundResponse("Panel");
        }

        return successResponse({
            actionSemantic: panel.actionSemantic ? JSON.parse(panel.actionSemantic) : null,
        });
    } catch (error) {
        return handleApiError(error, "get action semantic");
    }
}

// POST /api/episodes/[id]/panels/[panelId]/action-semantic
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: episodeId, panelId } = await getRouteParams(params);
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof Response) return authResult;
        const body = await request.json();
        const { action } = updateActionSemanticSchema.parse(body);

        const panel = await prisma.panel.findUnique({
            where: { id: panelId },
            include: {
                episode: {
                    select: {
                        id: true,
                        representationType: true,
                        stylePreset: true,
                    }
                }
            },
        });

        if (!panel || panel.episodeId !== episodeId) {
            return notFoundResponse("Panel");
        }

        const isActionStyle = isActionComicStyle(
            panel.episode.representationType,
            panel.episode.stylePreset
        );
        if (!isActionStyle) {
            return badRequestResponse("Action semantic is only available for Action Comic preset");
        }

        const task = await prisma.asyncTask.create({
            data: {
                episodeId,
                panelId,
                type: AsyncTaskType.ACTION_SEMANTIC,
                status: "PENDING",
                metadata: JSON.stringify({
                    panelId,
                    action: action || panel.action,
                }),
            },
        });

        return successResponse({
            taskId: task.id,
            message: "Action semantic task queued",
            async: true,
        }, 202);
    } catch (error) {
        return handleApiError(error, "analyze action semantic");
    }
}
