import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { getEpisodeId, handleApiError, successResponse } from "@/lib/api/utils";
import { requireEpisodeOwnership } from "@/lib/auth/utils";
import { NextResponse } from "next/server";

/**
 * GET /api/episodes/[id]/shots
 * Returns all shots for an episode, grouped by scene, ordered by shot.order.
 */
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);

        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof NextResponse) return authResult;

        const scenes = await prisma.scene.findMany({
            where: {
                story: { episodeId },
            },
            orderBy: { order: "asc" },
            include: {
                shots: {
                    orderBy: { order: "asc" },
                    select: {
                        id: true,
                        order: true,
                        panelId: true,
                        action: true,
                        dialogue: true,
                        dialogueSpeakerName: true,
                        emotion: true,
                        characters: true,
                        itemsOnScreen: true,
                        cameraType: true,
                        cameraAngle: true,
                        estimatedDuration: true,
                        createdAt: true,
                    },
                },
                episodeLocation: {
                    select: { name: true, setting: true },
                },
            },
        });

        return successResponse(scenes);
    } catch (error) {
        return handleApiError(error, "get shots");
    }
}
