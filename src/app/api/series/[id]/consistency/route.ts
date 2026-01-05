import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { handleApiError, successResponse, notFoundResponse } from "@/lib/apiUtils";

export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id: seriesId } = await params;
    try {
        const series = await prisma.series.findUnique({
            where: { id: seriesId },
            include: {
                plotThreads: {
                    include: {
                        episodes: true
                    }
                },
                timelineEvents: true,
                usedElements: true,
                outline: {
                    include: {
                        episodeBriefs: true
                    }
                }
            },
        });

        if (!series) {
            return notFoundResponse("Series");
        }

        const issues: Array<{
            id: string;
            type: "warning" | "error";
            category: "timeline" | "plot" | "pacing" | "completeness";
            title: string;
            description: string;
            entityId?: string;
        }> = [];

        // 1. Check for Timeline completeness
        const eventsWithoutTime = series.timelineEvents.filter(e => !e.eventTime);
        if (eventsWithoutTime.length > 0) {
            issues.push({
                id: "timeline-missing-time",
                type: "warning",
                category: "timeline",
                title: "Timeline events missing time",
                description: `${eventsWithoutTime.length} timeframe events have no specified story time.`,
            });
        }

        const episodeBriefs = series.outline?.episodeBriefs || [];

        // 2. Check for Abandoned Plot Threads (Setup but no recent updates)
        // Simple logic: if status is 'setup' and has appearances, but last appearance was 'long ago' (mock logic for now without full episode ordering)
        series.plotThreads.forEach(thread => {
            if (thread.status === "setup" && thread.episodes.length > 0) {
                // If we implemented episode ordering properly, we'd check if it's been X episodes
                // For now, checking if it has very few appearances despite being 'setup'
                if (thread.episodes.length < 2 && episodeBriefs.length > 3) {
                    issues.push({
                        id: `stalled-thread-${thread.id}`,
                        type: "warning",
                        category: "plot",
                        title: `Potentially stalled plot thread: ${thread.name}`,
                        description: "This thread was set up but hasn't had much development compared to the total episode count.",
                        entityId: thread.id,
                    });
                }
            }
            if (thread.episodes.length === 0) {
                issues.push({
                    id: `unused-thread-${thread.id}`,
                    type: "warning",
                    category: "plot",
                    title: `Unused plot thread: ${thread.name}`,
                    description: "This thread exists but hasn't been linked to any episode yet.",
                    entityId: thread.id,
                });
            }
        });

        // 3. Pacing Checks (Episode Briefs)
        const briefsWithoutSynops = episodeBriefs.filter(b => !b.synopsis || b.synopsis.length < 50);
        briefsWithoutSynops.forEach(brief => {
            issues.push({
                id: `brief-incomplete-${brief.id}`,
                type: "warning",
                category: "completeness",
                title: `Incomplete episode brief: Episode ${brief.episodeNumber}`,
                description: "Synopsis is empty or very short.",
                entityId: brief.id,
            });
        });

        // 4. Overused Elements
        series.usedElements.forEach(element => {
            if (element.usageCount > 3) {
                issues.push({
                    id: `overused-element-${element.id}`,
                    type: "warning",
                    category: "pacing",
                    title: `Repetitive element: ${element.description.substring(0, 30)}...`,
                    description: `This ${element.elementType} has been used ${element.usageCount} times. Consider variation.`,
                    entityId: element.id,
                });
            }
        });

        return successResponse({ issues });
    } catch (error) {
        return handleApiError(error, "run consistency checks");
    }
}
