import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, notFoundResponse, errorResponse } from "@/lib/api/utils";
import { requireEpisodeOwnership } from "@/lib/auth/utils";

/**
 * GET /api/episodes/[id]/panels/[panelId]/items
 * Get all items associated with a panel
 */
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: episodeId, panelId } = await params;
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof Response) return authResult;

        // Verify panel belongs to episode
        const panel = await prisma.panel.findUnique({
            where: { id: panelId },
            include: {
                items: {
                    orderBy: { name: 'asc' }
                }
            }
        });

        if (!panel || panel.episodeId !== episodeId) {
            return notFoundResponse("Panel");
        }

        return successResponse({ items: panel.items });
    } catch (error) {
        return handleApiError(error, "fetch panel items");
    }
}

/**
 * POST /api/episodes/[id]/panels/[panelId]/items
 * Set items for a panel (replaces existing items)
 * Body: { itemIds: string[] }
 */
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: episodeId, panelId } = await params;
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof Response) return authResult;
        const body = await request.json();
        const { itemIds } = body;

        if (!Array.isArray(itemIds)) {
            return errorResponse("itemIds must be an array", 400);
        }

        // Verify panel exists and belongs to episode
        const panel = await prisma.panel.findUnique({
            where: { id: panelId }
        });

        if (!panel || panel.episodeId !== episodeId) {
            return notFoundResponse("Panel");
        }

        // Verify all items belong to the same episode
        if (itemIds.length > 0) {
            const items = await prisma.episodeItem.findMany({
                where: {
                    id: { in: itemIds },
                    episodeId
                }
            });

            if (items.length !== itemIds.length) {
                return errorResponse("Some items do not belong to this episode", 400);
            }
        }

        // Update panel items using Prisma's set operation
        const updatedPanel = await prisma.panel.update({
            where: { id: panelId },
            data: {
                items: {
                    set: itemIds.map(id => ({ id }))
                }
            },
            include: {
                items: {
                    orderBy: { name: 'asc' }
                },
                scene: {
                    include: {
                        referenceImage: true,
                        episodeLocation: true,
                    }
                },
                seriesItem: true
            }
        });

        return successResponse({ panel: updatedPanel });
    } catch (error) {
        return handleApiError(error, "update panel items");
    }
}
