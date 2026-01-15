import type { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { getRouteParams, handleApiError, successResponse, notFoundResponse } from "@/lib/apiUtils";
import { generateShotTimelinePlan } from "@/lib/ai/shotTimelinePlanner";
import { formatShotTimeline } from "@/lib/video/shotTimelineFormatter";
import { generateTimelineGridDirectly } from "@/lib/image/keyframeGrid";
import { collectPanelReferenceImages } from "@/lib/video/referenceCollector";
import { getStyleContext } from "@/lib/style/composer";
import { saveImageToFile } from "@/lib/image/operations";

/**
 * POST /api/episodes/[id]/panels/[panelId]/shot-timeline
 * Generate Shot Timeline plan for a panel
 */
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: episodeId, panelId } = await getRouteParams(params);

        // Get panel with relations
        const panel = await prisma.panel.findFirst({
            where: { id: panelId, episodeId },
            include: {
                scene: {
                    include: {
                        episodeLocation: true,
                        items: true,
                    }
                },
                items: true,
            }
        });

        if (!panel) {
            return notFoundResponse("Panel");
        }

        // Get episode with characters
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                characters: {
                    include: {
                        referenceImages: true,
                        seriesCharacter: true,
                    }
                },
                series: true,
            }
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }

        // Get previous panel for continuity
        const previousPanel = await prisma.panel.findFirst({
            where: {
                episodeId,
                order: { lt: panel.order }
            },
            orderBy: { order: 'desc' }
        });

        // Prepare input for Shot Timeline generation
        const duration = panel.videoDuration || 4;
        const input = {
            action: panel.action || "",
            sceneDescription: panel.scene?.episodeLocation?.setting || null,
            emotion: panel.emotion || null,
            mood: null, // Can be extracted from enrichment if available
            cameraMotion: panel.cameraMotion || null,
            cameraType: panel.cameraType || null,
            focalLength: null, // Can be extracted from panel if stored
            dialogue: panel.dialogue || null,
            narration: null, // Can be extracted from panel if stored
            duration,
            visualEnrichment: null, // Can be extracted from panel enrichment if available
            previousPanelContext: previousPanel ? {
                action: previousPanel.action || undefined,
                emotion: previousPanel.emotion || undefined,
                cameraMotion: previousPanel.cameraMotion || undefined,
                transitionType: previousPanel.transitionType || undefined,
            } : null,
        };

        // Generate Shot Timeline plan
        const plan = await generateShotTimelinePlan(input);

        // Format for Sora prompt
        const formattedTimeline = formatShotTimeline(plan.phases);

        // Optionally generate grid image
        const body = await request.json().catch(() => ({}));
        const generateGrid = body.generateGrid !== false; // Default to true
        const saveToPanel = body.saveToPanel === true; // Default to false, user must explicitly request

        let gridImage: { imageData: string; mimeType: string; prompt: string } | null = null;
        let gridImageUrl: string | null = null;

        if (generateGrid && panel.imageUrl) {
            try {
                // Collect reference images
                const referenceImageUrls = collectPanelReferenceImages(
                    panel as Parameters<typeof collectPanelReferenceImages>[0],
                    episode as Parameters<typeof collectPanelReferenceImages>[1]
                );

                // Convert URLs to reference image format
                // Note: URLs will be converted to base64 by the provider (volcengine.ts)
                const referenceImages = referenceImageUrls
                    .filter((url, index, self) => url && self.indexOf(url) === index) // Remove duplicates
                    .map((url, index) => ({
                        data: url, // Pass URL, provider will convert to base64
                        mimeType: 'image/png',
                        label: index === 0 ? 'start_frame' : `ref_${index}`
                    }));

                // Get style context
                const styleContext = getStyleContext(episode);

                // Get character description (from main character or first character)
                const mainCharacter = episode.characters.find(c => c.isMain) || episode.characters[0];
                const characterDescription = mainCharacter?.appearance || "";

                // Generate grid
                const gridResult = await generateTimelineGridDirectly(
                    plan.phases,
                    {
                        startFrameImageUrl: panel.imageUrl, // Pass URL, provider will convert to base64
                        referenceImages,
                        styleContext,
                        characterDescription,
                        aspectRatio: episode.aspectRatio || "16:9",
                    }
                );

                gridImage = {
                    imageData: gridResult.imageData,
                    mimeType: gridResult.mimeType,
                    prompt: gridResult.prompt,
                };

                // Save grid image to file if requested
                if (saveToPanel && gridResult.imageData) {
                    const filename = `shot_timeline_grid_${panelId}_${Date.now()}.png`;
                    gridImageUrl = await saveImageToFile(gridResult.imageData, filename);
                }
            } catch (error) {
                console.error("[ShotTimeline] Failed to generate grid:", error);
                // Continue without grid
            }
        }

        // Save to panel if requested
        let saved = false;
        if (saveToPanel) {
            try {
                await prisma.panel.update({
                    where: { id: panelId },
                    data: {
                        shotTimeline: formattedTimeline,
                        ...(gridImageUrl && { shotTimelineGridImageUrl: gridImageUrl }),
                    }
                });
                saved = true;
            } catch (error) {
                console.error("[ShotTimeline] Failed to save to panel:", error);
                // Continue without saving - user can try again
            }
        }

        return successResponse({
            plan,
            formattedTimeline,
            gridImage,
            gridImageUrl,
            saved,
        });

    } catch (error) {
        return handleApiError(error, "generate shot timeline");
    }
}

/**
 * PATCH /api/episodes/[id]/panels/[panelId]/shot-timeline
 * Update shot timeline fields for a panel
 */
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string; panelId: string }> }
) {
    try {
        const { id: episodeId, panelId } = await getRouteParams(params);

        // Verify panel exists
        const panel = await prisma.panel.findFirst({
            where: { id: panelId, episodeId }
        });

        if (!panel) {
            return notFoundResponse("Panel");
        }

        const body = await request.json().catch(() => ({}));
        const { shotTimeline, shotTimelineGridImageUrl } = body;

        // Update panel
        const updated = await prisma.panel.update({
            where: { id: panelId },
            data: {
                ...(shotTimeline !== undefined && { shotTimeline }),
                ...(shotTimelineGridImageUrl !== undefined && { shotTimelineGridImageUrl }),
            }
        });

        return successResponse({
            panel: {
                id: updated.id,
                shotTimeline: updated.shotTimeline,
                shotTimelineGridImageUrl: updated.shotTimelineGridImageUrl,
            }
        });

    } catch (error) {
        return handleApiError(error, "update shot timeline");
    }
}
