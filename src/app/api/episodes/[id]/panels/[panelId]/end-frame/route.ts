import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { getEpisodeId, handleApiError, successResponse, badRequestResponse } from "@/lib/apiUtils";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import { AsyncTaskType } from "@prisma/client";

// POST /api/episodes/[id]/panels/[panelId]/end-frame
// Generate an end frame (or keyframe) using AI
export async function POST(
    request: NextRequest,
    context: { params: Promise<{ id: string; panelId: string }> }
) {
    const { id: episodeId, panelId } = await context.params;

    try {
        await getEpisodeId(Promise.resolve({ id: episodeId }));
        const body = await request.json();
        const { timeRatio, timeSec, keyframeId, action } = body;

        // Verify panel exists
        const panel = await prisma.panel.findUnique({
            where: { id: panelId },
        });

        if (!panel) {
            return badRequestResponse("Panel not found");
        }

        if (!panel.imageUrl) {
            return badRequestResponse("Panel must have a start image to generate keyframes");
        }

        const duration = panel.targetVideoDuration ?? panel.videoDuration ?? 5;
        let enrichment = null;
        const panelVisualEnrichment = (panel as { visualEnrichment?: string | null }).visualEnrichment;
        if (panelVisualEnrichment) {
            try {
                const parsed = typeof panelVisualEnrichment === "string"
                    ? JSON.parse(panelVisualEnrichment)
                    : panelVisualEnrichment;
                enrichment = {
                    reasoning: parsed?.reasoning,
                    staging: parsed?.staging,
                    lighting: parsed?.lighting,
                    actionSemantic: parsed?.actionSemantic,
                };
            } catch {
                enrichment = null;
            }
        }

        // Create a task for keyframe generation
        // Structure metadata to match ImageTaskMetadata in imageQueue.ts
        const metadata = {
            subType: "END_FRAME", // Critical: logic dispatch depends on this
            panelId,
            episodeId,
            startFrameUrl: panel.imageUrl, // Required by processEndFrameTask
            action: action || panel.action,
            // Pass through other potential params if needed from body or panel
            timeRatio,
            timeSec,
            keyframeId: keyframeId,
            duration,
            enrichment,
            imageGenModel: undefined,
            aspectRatio: undefined, // Will use default or episode settings if undefined
            cameraMotion: panel.cameraMotion,
            paramSource: "end-frame-route"
        };

        const task = await prisma.asyncTask.create({
            data: {
                episodeId,
                panelId,
                type: AsyncTaskType.IMAGE_GENERATION,
                status: "PENDING",
                metadata: JSON.stringify(metadata),
            }
        });

        // Trigger task processing by calling the tasks API (optional but speeds up dev)
        // We'll let the client or poller handle it, but for immediate response:
        // fetch(`${process.env.NEXT_PUBLIC_APP_URL}/api/episodes/${episodeId}/tasks`, { method: "POST" }).catch(() => {});

        return successResponse({
            taskId: task.id,
            status: "PENDING",
            message: "Keyframe generation started"
        }, 202);

    } catch (error) {
        return handleApiError(error, "generate keyframe");
    }
}

// PUT /api/episodes/[id]/panels/[panelId]/end-frame
// Upload a custom end frame (or keyframe)
export async function PUT(
    request: NextRequest,
    context: { params: Promise<{ id: string; panelId: string }> }
) {
    const { id: episodeId, panelId } = await context.params;

    try {
        await getEpisodeId(Promise.resolve({ id: episodeId }));

        const formData = await request.formData();
        const file = formData.get("file") as File;

        if (!file) {
            return badRequestResponse("No file provided");
        }

        const buffer = Buffer.from(await file.arrayBuffer());
        const filename = `keyframe_${panelId}_${Date.now()}_${uuidv4()}.png`;

        // Ensure directory exists
        const uploadDir = path.join(process.cwd(), "public", "uploads");
        await mkdir(uploadDir, { recursive: true });

        const filepath = path.join(uploadDir, filename);
        await writeFile(filepath, buffer);

        const imageUrl = `/uploads/${filename}`;

        return successResponse({
            imageUrl,
            message: "Keyframe uploaded successfully"
        });

    } catch (error) {
        return handleApiError(error, "upload keyframe");
    }
}
