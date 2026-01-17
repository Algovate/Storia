import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, getRouteParams } from "@/lib/api/utils";

// GET /api/episodes/[id]/items/[itemId]/usage - get item usage info
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string; itemId: string }> }
) {
    try {
        const { itemId } = await getRouteParams(params);

        // Get scenes that reference this item
        const scenes = await prisma.scene.findMany({
            where: { items: { some: { id: itemId } } },
            select: { id: true, name: true, order: true },
            orderBy: { order: 'asc' },
        });

        // Get panels that reference this item  
        const panels = await prisma.panel.findMany({
            where: { items: { some: { id: itemId } } },
            select: { id: true, order: true },
            orderBy: { order: 'asc' },
        });

        return successResponse({
            scenes,
            panels,
        });
    } catch (error) {
        return handleApiError(error, "get item usage");
    }
}
