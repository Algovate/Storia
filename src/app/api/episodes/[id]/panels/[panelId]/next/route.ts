
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { getNextPanel } from "@/lib/panels/serverUtils";
import { requireEpisodeOwnership } from "@/lib/auth/utils";

export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    const { id: episodeId, panelId } = await params;

    try {
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof Response) return authResult;

        const currentPanel = await prisma.panel.findUnique({
            where: { id: panelId },
            select: { order: true, episodeId: true }
        });

        if (!currentPanel || currentPanel.episodeId !== episodeId) {
            return NextResponse.json({ error: "Current panel not found" }, { status: 404 });
        }

        const nextPanel = await getNextPanel(episodeId, currentPanel.order);

        if (!nextPanel) {
            return NextResponse.json({ nextPanel: null });
        }

        return NextResponse.json({
            nextPanel: {
                id: nextPanel.id,
                imageUrl: nextPanel.imageUrl,
                shotTimelineGridImageUrl: nextPanel.shotTimelineGridImageUrl
            }
        });
    } catch (error) {
        console.error("[NextPanelAPI] Failed to fetch next panel:", error);
        return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
}
