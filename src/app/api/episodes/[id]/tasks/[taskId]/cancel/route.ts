import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import {
    getEpisodeId,
    handleApiError,
    successResponse,
    notFoundResponse,
    errorResponse,
} from "@/lib/api/utils";
import { emitTaskUpdate } from "@/lib/ws";

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; taskId: string }> }
) {
    try {
        const { id: episodeId, taskId } = await params;

        const task = await prisma.asyncTask.findUnique({
            where: { id: taskId },
        });

        if (!task || task.episodeId !== episodeId) {
            return notFoundResponse("Task");
        }

        // Only allow cancelling PENDING or RUNNING tasks
        if (task.status !== "PENDING" && task.status !== "RUNNING") {
            return errorResponse("Can only cancel pending or running tasks", 400);
        }

        // Update task status
        const updatedTask = await prisma.asyncTask.update({
            where: { id: taskId },
            data: {
                status: "CANCELLED",
                error: "Cancelled by user",
            },
        });

        // Emit update
        emitTaskUpdate({
            taskId: updatedTask.id,
            episodeId: updatedTask.episodeId,
            status: "CANCELLED",
            error: "Cancelled by user"
        });

        return successResponse({
            taskId: updatedTask.id,
            status: "CANCELLED",
            message: "Task cancelled successfully",
        });

    } catch (error) {
        return handleApiError(error, "cancel task");
    }
}
