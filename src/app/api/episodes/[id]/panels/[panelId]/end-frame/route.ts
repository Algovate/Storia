import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, badRequestResponse } from "@/lib/api/utils";
import { writeFile, mkdir } from "fs/promises";
import path from "path";
import { uuidv4Async } from "@/lib/utils/uuid";
import { AsyncTaskType } from "@prisma/client";
import {
    createKeyframeId,
    parsePanelKeyframes,
    normalizePanelKeyframes,
    serializePanelKeyframes,
} from "@/lib/panels/keyframes";
import { requireEpisodeOwnership } from "@/lib/auth/utils";

// POST /api/episodes/[id]/panels/[panelId]/end-frame
// Generate a keyframe using AI. End frame (timeRatio >= 1) is upload-only — not generated.
export async function POST(
    request: NextRequest,
    context: { params: Promise<{ id: string; panelId: string }> }
) {
    const { id: episodeId, panelId } = await context.params;

    try {
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof Response) return authResult;

        const body = await request.json().catch(() => ({}));
        const { timeRatio, timeSec, keyframeId, action } = body;

        // Verify panel exists
        const panel = await prisma.panel.findFirst({
            where: { id: panelId, episodeId },
        });

        if (!panel) {
            return badRequestResponse("Panel not found");
        }

        if (!panel.imageUrl) {
            return badRequestResponse("Panel must have a start image to generate keyframes");
        }

        const duration = panel.targetVideoDuration ?? panel.videoDuration ?? 10;
        const effectiveRatio = typeof timeSec === "number" && duration > 0
            ? Math.min(1, Math.max(0, timeSec / duration))
            : (typeof timeRatio === "number" ? Math.min(1, Math.max(0, timeRatio)) : 1);

        // 尾帧（timeRatio >= 1）不支持生成，仅支持上传；主要用于与后续分镜链接
        if (effectiveRatio >= 0.999) {
            return badRequestResponse(
                "尾帧不支持生成，请上传图像。尾帧主要用于与后续分镜链接。End frame is upload-only."
            );
        }

        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            select: { aspectRatio: true }
        });

        const enrichment = null;

        const metadata = {
            subType: "END_FRAME",
            panelId,
            episodeId,
            startFrameUrl: panel.imageUrl,
            action: action || panel.action,
            timeRatio: effectiveRatio,
            timeSec,
            keyframeId: keyframeId,
            duration,
            enrichment,
            imageGenModel: undefined,
            aspectRatio: episode?.aspectRatio || undefined,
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
// Upload a custom end frame. Persisted as keyframe (timeRatio 1); used mainly for linking to next panel.
export async function PUT(
    request: NextRequest,
    context: { params: Promise<{ id: string; panelId: string }> }
) {
    const { id: episodeId, panelId } = await context.params;

    try {
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof Response) return authResult;

        const formData = await request.formData();
        const file = formData.get("file") as File;

        if (!file) {
            return badRequestResponse("No file provided");
        }

        const panel = await prisma.panel.findFirst({
            where: { id: panelId, episodeId },
        });
        if (!panel) {
            return badRequestResponse("Panel not found");
        }

        const buffer = Buffer.from(await file.arrayBuffer());
        const filename = `keyframe_${panelId}_${Date.now()}_${await uuidv4Async()}.png`;

        const uploadDir = path.join(process.cwd(), "public", "uploads");
        await mkdir(uploadDir, { recursive: true });

        const filepath = path.join(uploadDir, filename);
        await writeFile(filepath, buffer);

        const imageUrl = `/uploads/${filename}`;

        const duration = panel.targetVideoDuration ?? panel.videoDuration ?? 10;
        const existingKeyframes = parsePanelKeyframes(panel.keyframes);
        const endFrameId = createKeyframeId();
        const withoutEnd = existingKeyframes.filter((kf) => (kf.timeRatio ?? 0) < 0.999);
        const nextKeyframes = normalizePanelKeyframes(
            [...withoutEnd, { id: endFrameId, timeRatio: 1, timeSec: duration, imageUrl }],
            duration
        );
        const keyframesJson = serializePanelKeyframes(nextKeyframes);

        await prisma.panel.update({
            where: { id: panelId },
            data: { keyframes: keyframesJson },
        });

        return successResponse({
            imageUrl,
            keyframes: nextKeyframes,
            message: "尾帧上传成功，已保存。主要用于与后续分镜链接。"
        });

    } catch (error) {
        return handleApiError(error, "upload keyframe");
    }
}
