import prisma from "@/lib/infra/db";
import { AsyncTaskType } from "@prisma/client";
import { handleApiError, successResponse } from "@/lib/api/utils";

export async function POST(req: Request) {
    try {
        const body = await req.json().catch(() => ({}));
        const { generateMissing, apiKey } = body;

        const metadata: { generateMissing?: boolean; apiKey?: string } = {
            generateMissing: Boolean(generateMissing),
        };

        if (apiKey) {
            metadata.apiKey = apiKey;
        }

        const task = await prisma.asyncTask.create({
            data: {
                episodeId: "LIBRARY_SYSTEM",
                type: AsyncTaskType.SFX_SYNC,
                status: "PENDING",
                metadata: JSON.stringify(metadata),
            },
        });

        const protocol = req.headers.get("x-forwarded-proto") || "http";
        const host = req.headers.get("host");
        if (host) {
            fetch(`${protocol}://${host}/api/episodes/LIBRARY_SYSTEM/tasks`, { method: "POST" }).catch(() => { });
        }

        return successResponse({
            taskId: task.id,
            message: "SFX sync task queued",
            async: true,
        }, 202);
    } catch (error) {
        return handleApiError(error, "sync sfx library");
    }
}
