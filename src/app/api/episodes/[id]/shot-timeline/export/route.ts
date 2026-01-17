import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { getEpisodeId, handleApiError, successResponse, notFoundResponse } from "@/lib/api/utils";

// =============================================================================
// GET /api/episodes/[id]/shot-timeline/export
// =============================================================================

/**
 * Export all shot timelines for an episode, organized by panel
 * 
 * Response:
 * - episodeId: string
 * - episodeName: string
 * - totalPanels: number
 * - panels: Array<{ panelId, order, action, shotTimeline, phases }>
 * - fullTimeline: string (concatenated version for Sora)
 */
export async function GET(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);

        // Fetch episode with panels
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                panels: {
                    orderBy: { order: 'asc' },
                    select: {
                        id: true,
                        order: true,
                        action: true,
                        dialogue: true,
                        narration: true,
                        emotion: true,
                        cameraType: true,
                        shotTimeline: true,
                        shotTimelinePlanJson: true,
                        shotTimelineUpdatedAt: true,
                        targetVideoDuration: true,
                        videoDuration: true,
                    }
                },
            }
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }

        // Build panel list with parsed timeline data
        const panels = episode.panels.map(panel => {
            let phases: unknown[] = [];
            let phaseCount = 0;
            let reasoning = "";

            if (panel.shotTimelinePlanJson) {
                try {
                    const plan = JSON.parse(panel.shotTimelinePlanJson);
                    phases = plan.phases || [];
                    phaseCount = plan.phaseCount || phases.length;
                    reasoning = plan.reasoning || "";
                } catch {
                    // Ignore parse errors
                }
            }

            return {
                panelId: panel.id,
                order: panel.order,
                action: panel.action,
                dialogue: panel.dialogue,
                narration: panel.narration,
                emotion: panel.emotion,
                cameraType: panel.cameraType,
                duration: panel.targetVideoDuration ?? panel.videoDuration ?? 4,
                hasTimeline: !!panel.shotTimeline,
                shotTimeline: panel.shotTimeline,
                phaseCount,
                phases,
                reasoning,
                updatedAt: panel.shotTimelineUpdatedAt,
            };
        });

        // Build full concatenated timeline for Sora
        const fullTimelineLines: string[] = [];
        for (const panel of panels) {
            if (panel.shotTimeline) {
                fullTimelineLines.push(`## Panel ${panel.order}: ${panel.action?.substring(0, 50) || 'No action'}...`);
                fullTimelineLines.push(panel.shotTimeline);
                fullTimelineLines.push("");
            }
        }

        const panelsWithTimeline = panels.filter(p => p.hasTimeline);
        const panelsWithoutTimeline = panels.filter(p => !p.hasTimeline);

        return successResponse({
            episodeId,
            episodeName: episode.name,
            totalPanels: panels.length,
            panelsWithTimeline: panelsWithTimeline.length,
            panelsWithoutTimeline: panelsWithoutTimeline.length,
            panels,
            fullTimeline: fullTimelineLines.join("\n"),
            missingPanelOrders: panelsWithoutTimeline.map(p => p.order),
        });

    } catch (error) {
        return handleApiError(error, "export shot timelines");
    }
}
