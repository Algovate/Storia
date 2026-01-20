import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";

/**
 * GET /api/audit/panel-media/[panelId]
 * Fetch media URLs for a specific panel (for audit log media preview)
 */
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ panelId: string }> }
) {
    try {
        const { panelId } = await params;

        const panel = await prisma.panel.findUnique({
            where: { id: panelId },
            include: {
                selectedImageGeneration: {
                    select: { imageUrl: true },
                },
                selectedVideoGeneration: {
                    select: { videoUrl: true },
                },
                selectedAiVideoGeneration: {
                    select: { aiVideoUrl: true },
                },
            },
        });

        if (!panel) {
            return NextResponse.json(
                { error: "Panel not found" },
                { status: 404 }
            );
        }

        // Use selected generation URLs if available, otherwise fall back to panel URLs
        const imageUrl = panel.selectedImageGeneration?.imageUrl || panel.imageUrl;
        const videoUrl = panel.selectedVideoGeneration?.videoUrl || panel.videoUrl;
        const aiVideoUrl = panel.selectedAiVideoGeneration?.aiVideoUrl || panel.aiVideoUrl;

        return NextResponse.json({
            imageUrl,
            videoUrl,
            aiVideoUrl,
            audioUrl: panel.audioUrl,
            order: panel.order,
        });
    } catch (error) {
        console.error("[API] Error fetching panel media:", error);
        return NextResponse.json(
            { error: "Failed to fetch panel media" },
            { status: 500 }
        );
    }
}
