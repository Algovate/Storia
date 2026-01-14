import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { successResponse, errorResponse } from "@/lib/api/response";

export async function PATCH(
    req: NextRequest,
    { params }: { params: Promise<{ id: string; locationId: string }> }
) {
    try {
        const { locationId } = await params;
        const body = await req.json();

        const updated = await prisma.episodeLocation.update({
            where: { id: locationId },
            data: body,
        });

        return NextResponse.json(updated);
    } catch (error) {
        console.error("[Location Update API]", error);
        return errorResponse("Failed to update location", 500);
    }
}

export async function DELETE(
    req: NextRequest,
    { params }: { params: Promise<{ id: string; locationId: string }> }
) {
    try {
        const { locationId } = await params;

        // Check if location is referenced by scenes
        const referencingScenes = await prisma.scene.findMany({
            where: {
                OR: [
                    { episodeLocationId: locationId },
                    { seriesLocationId: locationId }
                ]
            },
            select: { id: true, name: true, order: true },
        });

        if (referencingScenes.length > 0) {
            const sceneNames = referencingScenes
                .map(s => s.name || `场景 ${s.order + 1}`)
                .slice(0, 3)
                .join('、');
            const moreText = referencingScenes.length > 3 ? ' 等' : '';

            return errorResponse(
                `Location is referenced by ${referencingScenes.length} 个场景 (${sceneNames}${moreText})`,
                400
            );
        }

        await prisma.episodeLocation.delete({
            where: { id: locationId },
        });
        return successResponse({ success: true });
    } catch (error) {
        console.error("[Location Delete API]", error);
        return errorResponse("Failed to delete location", 500);
    }
}
