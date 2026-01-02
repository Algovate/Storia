import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { z } from "zod";
import {
    getProjectId,
    handleApiError,
    successResponse,
    notFoundResponse,
} from "@/lib/apiUtils";
import { AsyncTaskType } from "@prisma/client";

const parseStorySchema = z.object({
    rawText: z.string().min(10, "故事内容至少需要10个字符"),
});

// POST /api/projects/[id]/story/parse - Parse story and create scenes/panels (Async)
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const projectId = await getProjectId(params);
        const body = await request.json();
        const { rawText } = parseStorySchema.parse(body);

        const project = await prisma.project.findUnique({
            where: { id: projectId },
        });

        if (!project) {
            return notFoundResponse("Project");
        }

        // Determine parameters from project settings
        const narrationPreference = (project.narrationPreference === "auto" ||
            project.narrationPreference === "low" ||
            project.narrationPreference === "none")
            ? project.narrationPreference as "auto" | "low" | "none"
            : "auto";

        const targetDuration = project.targetDuration || 180;

        // Create Async Task
        const task = await prisma.asyncTask.create({
            data: {
                projectId,
                type: AsyncTaskType.STORY_PARSING,
                status: "PENDING",
                metadata: JSON.stringify({
                    rawText,
                    narrationPreference,
                    targetDuration
                }),
            }
        });

        return successResponse({
            taskId: task.id,
            message: "Story parsing task queued",
        }, 202);

    } catch (error) {
        return handleApiError(error, "parse story");
    }
}
