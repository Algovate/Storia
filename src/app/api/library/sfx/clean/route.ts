import prisma from "@/lib/infra/db";
import { AsyncTaskType } from "@prisma/client";
import { handleApiError, successResponse } from "@/lib/api/utils";

export async function POST(req: Request) {
    try {
        const { prune } = await req.json().catch(() => ({ prune: false }));

        const task = await prisma.asyncTask.create({
            data: {
                episodeId: "LIBRARY_SYSTEM",
                type: AsyncTaskType.SFX_CLEAN,
                status: "PENDING",
                metadata: JSON.stringify({ prune: Boolean(prune) }),
            },
        });

        const protocol = req.headers.get("x-forwarded-proto") || "http";
        const host = req.headers.get("host");
        if (host) {
            fetch(`${protocol}://${host}/api/episodes/LIBRARY_SYSTEM/tasks`, { method: "POST" }).catch(() => { });
        }

        return successResponse({
            taskId: task.id,
            message: "SFX clean task queued",
            async: true,
        }, 202);
    } catch (error) {
        return handleApiError(error, "clean sfx library");
    }
}
