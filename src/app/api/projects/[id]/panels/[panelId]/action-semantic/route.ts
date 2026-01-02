import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { z } from "zod";
import {
    getRouteParams,
    handleApiError,
    successResponse,
    notFoundResponse,
    badRequestResponse,
} from "@/lib/apiUtils";
import { AsyncTaskType } from "@prisma/client";

const updateActionSemanticSchema = z.object({
    action: z.string().optional(),
});

// GET /api/projects/[id]/panels/[panelId]/action-semantic
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: projectId, panelId } = await getRouteParams(params);

        const panel = await prisma.panel.findUnique({
            where: { id: panelId },
            include: { project: true },
        });

        if (!panel || panel.projectId !== projectId) {
            return notFoundResponse("Panel");
        }

        return successResponse({
            actionSemantic: panel.actionSemantic ? JSON.parse(panel.actionSemantic) : null,
        });
    } catch (error) {
        return handleApiError(error, "get action semantic");
    }
}

// POST /api/projects/[id]/panels/[panelId]/action-semantic
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: projectId, panelId } = await getRouteParams(params);
        const body = await request.json();
        const { action } = updateActionSemanticSchema.parse(body);

        const panel = await prisma.panel.findUnique({
            where: { id: panelId },
            include: { project: true },
        });

        if (!panel || panel.projectId !== projectId) {
            return notFoundResponse("Panel");
        }

        const comicMode = (panel.project.comicMode as string) || "normal";

        if (comicMode !== "action") {
            return badRequestResponse("Action semantic is only available for Action Comic Mode");
        }

        const task = await prisma.asyncTask.create({
            data: {
                projectId,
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
