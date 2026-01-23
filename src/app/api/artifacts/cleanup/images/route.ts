/**
 * POST /api/artifacts/cleanup/images
 * Trigger image artifact cleanup task
 */

import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { AsyncTaskType } from "@prisma/client";
import { handleApiError, successResponse } from "@/lib/api/utils";

export async function POST(req: NextRequest) {
    try {
        const task = await prisma.asyncTask.create({
            data: {
                episodeId: "SYSTEM", // System-level task
                type: AsyncTaskType.IMAGE_ARTIFACT_CLEANUP,
                status: "PENDING",
                metadata: JSON.stringify({ triggered: "manual" }),
            },
        });

        // Trigger task processing
        const protocol = req.headers.get("x-forwarded-proto") || "http";
        const host = req.headers.get("host");
        if (host) {
            fetch(`${protocol}://${host}/api/episodes/SYSTEM/tasks`, { method: "POST" }).catch(() => {});
        }

        return successResponse(
            {
                taskId: task.id,
                message: "Image artifact cleanup task queued",
                async: true,
            },
            202
        );
    } catch (error) {
        return handleApiError(error, "trigger image artifact cleanup");
    }
}
