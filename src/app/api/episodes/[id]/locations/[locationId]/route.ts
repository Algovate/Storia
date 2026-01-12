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
        await prisma.episodeLocation.delete({
            where: { id: locationId },
        });
        return successResponse({ success: true });
    } catch (error) {
        console.error("[Location Delete API]", error);
        return errorResponse("Failed to delete location", 500);
    }
}
