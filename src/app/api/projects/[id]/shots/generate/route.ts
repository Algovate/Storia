import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { getProjectId, handleApiError, successResponse, notFoundResponse, badRequestResponse } from "@/lib/apiUtils";
import { z } from "zod";
import { AsyncTaskStatus, AsyncTaskType } from "@prisma/client";
import { emitTaskComplete, emitTaskUpdate } from "@/lib/socket";

// =============================================================================
// Schema
// =============================================================================

const generateShotSchema = z.object({
    panelId: z.string().optional(),
    panelIds: z.array(z.string()).optional(),
    model: z.enum([
        'local-ffmpeg',
        'volcengine-seedance',
        'volcengine-seedance-1-5-pro',
        'volcengine-seedance-1-0-pro',
        'volcengine-seedance-pro-fast',
        'volcengine-seedance-pro',
        'volcengine-seedance-lite'
    ]).optional(),
    skipInference: z.boolean().optional(),
}).refine(data => data.panelId || (data.panelIds && data.panelIds.length > 0), {
    message: "Either panelId or panelIds must be provided",
});

// =============================================================================
// POST /api/projects/[id]/shots/generate
// =============================================================================

export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const projectId = await getProjectId(params);
        const body = await request.json();
        const { panelId, panelIds, model, skipInference } = generateShotSchema.parse(body);

        // Get panel IDs to process
        const targetPanelIds = panelIds || (panelId ? [panelId] : []);

        // Fetch panels with project validation
        const panels = await prisma.panel.findMany({
            where: {
                id: { in: targetPanelIds },
                projectId,
            },
            orderBy: { order: 'asc' },
        });

        if (panels.length === 0) {
            return notFoundResponse("Panels");
        }

        // Validate all panels have images
        const panelsWithoutImages = panels.filter(p => !p.imageUrl);
        if (panelsWithoutImages.length > 0) {
            return badRequestResponse(
                `Panels without images: ${panelsWithoutImages.map(p => p.order).join(', ')}`
            );
        }

        const selectedModel = model || 'local-ffmpeg';

        const parentTask = await prisma.asyncTask.create({
            data: {
                projectId,
                type: AsyncTaskType.VIDEO_GENERATION,
                status: panels.length > 0 ? AsyncTaskStatus.RUNNING : AsyncTaskStatus.SUCCEEDED,
                progress: panels.length > 0 ? 0 : 100,
                metadata: JSON.stringify({
                    batch: true,
                    total: panels.length,
                    model: selectedModel,
                    skipInference,
                    panelIds: targetPanelIds
                })
            }
        });

        if (panels.length > 0) {
            await prisma.asyncTask.createMany({
                data: panels.map(panel => ({
                    projectId,
                    panelId: panel.id,
                    type: AsyncTaskType.VIDEO_GENERATION,
                    status: AsyncTaskStatus.PENDING,
                    model: selectedModel,
                    metadata: JSON.stringify({
                        parentTaskId: parentTask.id,
                        model: selectedModel,
                        skipInference
                    })
                }))
            });
        }

        emitTaskUpdate({
            projectId,
            taskId: parentTask.id,
            status: parentTask.status,
            progress: parentTask.progress ?? undefined
        });

        if (parentTask.status === AsyncTaskStatus.SUCCEEDED) {
            emitTaskComplete({
                projectId,
                taskId: parentTask.id,
                status: parentTask.status,
                progress: parentTask.progress ?? 100
            });
        }

        return successResponse({
            taskId: parentTask.id,
            queued: panels.length,
            message: `Queued ${panels.length} videos using ${selectedModel}`,
        });

    } catch (error) {
        return handleApiError(error, "generate shots");
    }
}
