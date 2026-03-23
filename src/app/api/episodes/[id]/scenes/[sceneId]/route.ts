import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { z } from "zod";
import {
    getRouteParams,
    handleApiError,
    successResponse,
    notFoundResponse,
} from "@/lib/api/utils";
import { requireEpisodeOwnership } from "@/lib/auth/utils";

const updateSceneSchema = z.object({
    description: z.string().min(1, "场景描述不能为空").optional(),
    mood: z.string().nullable().optional(),
    // setting removed - location information is now in EpisodeLocation
    evidenceRefs: z.string().nullable().optional(),
    evidenceNote: z.string().nullable().optional(),
    sceneReason: z.string().nullable().optional(),
    episodeLocationId: z.string().optional(), // Added episodeLocationId to schema
});

// GET /api/episodes/[id]/scenes/[sceneId] - Get scene details
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; sceneId: string }> }
) {
    try {
        const { id: episodeId, sceneId } = await getRouteParams(params);

        // Check ownership
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof NextResponse) return authResult;

        const scene = await prisma.scene.findFirst({
            where: {
                id: sceneId,
                story: { episodeId },
            },
            include: {
                panels: { orderBy: { order: "asc" } },
            },
        });

        if (!scene) {
            return notFoundResponse("Scene");
        }

        return successResponse({ scene });
    } catch (error) {
        return handleApiError(error, "fetch scene");
    }
}

// PATCH /api/episodes/[id]/scenes/[sceneId] - Update scene
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; sceneId: string }> }
) {
    try {
        const { id: episodeId, sceneId } = await getRouteParams(params);

        // Check ownership
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof NextResponse) return authResult;

        const body = await request.json();
        const updateData = updateSceneSchema.parse(body);

        const existingScene = await prisma.scene.findFirst({
            where: {
                id: sceneId,
                story: { episodeId },
            },
        });

        if (!existingScene) {
            return notFoundResponse("Scene");
        }

        const scene = await prisma.scene.update({
            where: { id: sceneId },
            data: updateData,
            include: {
                panels: { orderBy: { order: "asc" } },
            },
        });

        return successResponse({ scene, message: "场景已更新" });
    } catch (error) {
        return handleApiError(error, "update scene");
    }
}
