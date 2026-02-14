import { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { getEpisodeId, handleApiError, successResponse, notFoundResponse } from "@/lib/api/utils";
import { generateEpisodeShotTimelines, type PanelTimelineInput, type CharacterInfo } from "@/lib/ai/episodeShotTimelinePlanner";
import { z } from "zod";
import { getSceneLocationSetting } from "@/lib/scene/utils";

// =============================================================================
// Schema
// =============================================================================

const generateAllSchema = z.object({
    panelIds: z.array(z.string()).optional(), // If not provided, generate for all panels
    skipExisting: z.boolean().optional().default(false), // Skip panels that already have shot timeline
    saveResults: z.boolean().optional().default(true), // Whether to save results to database
    dryRun: z.union([z.boolean(), z.string()]).transform(val => {
        if (typeof val === 'boolean') return val;
        return val === 'true';
    }).optional().default(false), // Dry run mode
});

// =============================================================================
// POST /api/episodes/[id]/shot-timeline/generate-all
// =============================================================================

/**
 * Generate Shot Timelines for all panels in an episode with a single LLM call
 * 
 * Request body:
 * - panelIds?: string[] - Specific panels to include (defaults to all panels)
 * - skipExisting?: boolean - Skip panels that already have shot timeline (default: false)
 * - saveResults?: boolean - Whether to save results to database (default: true)
 * - dryRun?: boolean - Dry run mode (default: false)
 * 
 * Response:
 * - success: boolean
 * - totalPanels: number
 * - generatedCount: number
 * - skippedCount: number
 * - results: Array<{ panelId, panelOrder, saved }>
 * - globalReasoning: string
 */
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);
        const body = await request.json().catch(() => ({}));
        const { panelIds, skipExisting, saveResults, dryRun } = generateAllSchema.parse(body);

        // Fetch episode with panels, characters, series, and story
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                panels: {
                    orderBy: { order: 'asc' },
                    include: {
                        scene: {
                            include: {
                                episodeLocation: true,
                            }
                        }
                    }
                },
                story: true,
                series: true,
                characters: true,
            }
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }

        // Filter panels
        let panelsToProcess = episode.panels;

        // Filter by panelIds if provided
        if (panelIds && panelIds.length > 0) {
            panelsToProcess = panelsToProcess.filter(p => panelIds.includes(p.id));
        }

        // Filter out panels with existing timeline if skipExisting
        const skippedPanels: string[] = [];
        if (skipExisting) {
            panelsToProcess = panelsToProcess.filter(p => {
                if (p.shotTimeline || p.shotTimelineGridImageUrl) {
                    skippedPanels.push(p.id);
                    return false;
                }
                return true;
            });
        }

        if (panelsToProcess.length === 0) {
            return successResponse({
                success: true,
                totalPanels: episode.panels.length,
                generatedCount: 0,
                skippedCount: skippedPanels.length,
                results: [],
                globalReasoning: "没有需要生成的分镜",
                message: skipExisting ? "所有分镜已有 Shot Timeline" : "没有找到分镜"
            });
        }

        // Prepare panel inputs with enriched info
        const panelInputs: PanelTimelineInput[] = panelsToProcess.map(panel => ({
            id: panel.id,
            order: panel.order,
            action: panel.action || "",
            sceneDescription: getSceneLocationSetting(panel.scene) || null,
            emotion: panel.emotion || null,
            dialogue: panel.dialogue || null,

            cameraMotion: panel.cameraMotion || null,
            cameraType: panel.cameraType || null,
            cameraAngle: panel.cameraAngle || null,
            rhythmTag: panel.rhythmTag || null,
            startFrameDescription: panel.startFrameDescription ?? null,
            duration: panel.targetVideoDuration ?? panel.videoDuration ?? 4,
            actionSemantic: panel.actionSemantic || null,
        }));

        // Prepare character info
        const characters: CharacterInfo[] = episode.characters.map(char => ({
            name: char.name,
            role: char.isMain ? 'protagonist' : 'supporting',
            emotionArc: null, // Could be derived from panel emotions if needed
        }));

        // Generate timelines with single LLM call
        const result = await generateEpisodeShotTimelines({
            episodeId,
            episodeName: episode.name,
            panels: panelInputs,
            // Episode context
            episodeDescription: episode.description || null,
            toneGuideline: episode.toneGuideline || null,
            cinematicStyle: episode.cinematicStyle || null,
            // Series context
            seriesName: episode.series?.name || null,
            seriesGenre: episode.series?.description || null,  // Series description as genre context
            // Story and characters
            fullStory: episode.story?.rawText || null,
            characters: characters.length > 0 ? characters : undefined,
            dryRun,
        });

        // If dry run, return early with prompt info
        if (dryRun) {
            return successResponse({
                success: true,
                dryRun: true,
                totalPanels: panelsToProcess.length,
                ...result,
            });
        }

        // Save results to database if requested
        const saveResults2: Array<{ panelId: string; panelOrder: number; saved: boolean; error?: string }> = [];

        if (saveResults && result.panels.length > 0) {
            for (const panelResult of result.panels) {
                try {
                    await prisma.panel.update({
                        where: { id: panelResult.panelId },
                        data: {
                            shotTimeline: panelResult.formattedTimeline,
                            shotTimelinePlanJson: JSON.stringify(panelResult.plan),
                            shotTimelineUpdatedAt: new Date(),
                        }
                    });
                    saveResults2.push({
                        panelId: panelResult.panelId,
                        panelOrder: panelResult.panelOrder,
                        saved: true,
                    });
                } catch (error) {
                    console.error(`[GenerateAll] Failed to save panel ${panelResult.panelId}:`, error);
                    saveResults2.push({
                        panelId: panelResult.panelId,
                        panelOrder: panelResult.panelOrder,
                        saved: false,
                        error: error instanceof Error ? error.message : "Unknown error",
                    });
                }
            }
        }

        return successResponse({
            success: true,
            totalPanels: episode.panels.length,
            generatedCount: result.panels.length,
            skippedCount: skippedPanels.length,
            results: saveResults2.length > 0 ? saveResults2 : result.panels.map(p => ({
                panelId: p.panelId,
                panelOrder: p.panelOrder,
                saved: saveResults,
            })),
            globalReasoning: result.globalReasoning,
            message: `成功为 ${result.panels.length} 个分镜生成 Shot Timeline`,
        });

    } catch (error) {
        return handleApiError(error, "generate all shot timelines");
    }
}
