import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { apiHandler, successResponse, getEpisodeId } from "@/lib/api/utils";
import { AsyncTaskType } from "@prisma/client";

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    return apiHandler(async () => {
        const episodeId = await getEpisodeId(params);

        const body = await request.json();
        const { type, prompt, currentText, genre, length } = body;

        if (!type || !["create", "improve"].includes(type)) {
            throw new Error("Invalid generation type. Must be 'create' or 'improve'.");
        }

        if (type === "create" && !prompt) throw new Error("Prompt is required for story generation.");
        if (type === "improve") {
            if (!currentText) throw new Error("Current text is required for story improvement.");
            if (!prompt) throw new Error("Improvement instruction is required.");
        }

        // Get episode for representationType
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            select: {
                id: true,
                representationType: true,
            },
        });

        // Create Async Task
        const task = await prisma.asyncTask.create({
            data: {
                episodeId,
                type: AsyncTaskType.STORY_GENERATION,
                status: "PENDING",
                metadata: JSON.stringify({
                    type,
                    prompt,
                    currentText,
                    genre,
                    length,
                    representationType: episode?.representationType
                }),

            }
        });


        // Trigger worker (Fire and Forget)
        // We fetch the tasks endpoint to trigger processing immediately
        const protocol = request.headers.get("x-forwarded-proto") || "http";
        const host = request.headers.get("host");
        const tasksUrl = `${protocol}://${host}/api/episodes/${episodeId}/tasks`;

        // Use setImmediate or similar to not block? 
        // In Next.js App Router, fetch is just a promise. We can't easily fire-and-forget without waiting unless we don't await.
        // But Vercel might kill it. 
        // However, the worker (tasks/route.ts) is fast (it just finds task and calls handler). 
        // Wait, the worker CALLS the handler and WAITS for it (await handleStoryGenerationTask).
        // So hitting the worker IS synchronous processing!

        // CORRECTION: The worker logic I wrote in tasks/route.ts processes the task synchronously during the POST request.
        // If I trigger it here and `await` it, I defeat the purpose.
        // If I don't await it, Vercel kills it.

        // SOLUTION: The CLIENT (useAsyncTaskWaiter) polls the tasks endpoint.
        // The `useAsyncTaskWaiter` hook logic calls `tasks` endpoint periodically (if we set it up to poll) OR relies on WebSocket.
        // My `useAsyncTaskWaiter` has a `waitForTask` that polls `tasks` endpoint if socket is silent?
        // Let's check `useAsyncTaskWaiter` logic.
        // uses `fetch(`/api/episodes/${episodeId}/tasks`)` periodically?
        // No, it uses `waitForTask` which does... what?

        // It triggers ONCE: `await fetch(\`/api/episodes/${episodeId}/tasks\`, { method: "POST" });`
        // Then it waits for Socket or Timeout (which polls).

        // So, simply returning the taskId is enough. The client hook calls POST /tasks which triggers the worker.
        // This is perfectly async from the perspective of THIS route.

        return successResponse({
            taskId: task.id,
            message: "Story generation task queued"
        }, 202);
    });
}
