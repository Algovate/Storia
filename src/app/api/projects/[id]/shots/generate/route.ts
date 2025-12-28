import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { getProjectId, handleApiError, successResponse, notFoundResponse, badRequestResponse } from "@/lib/apiUtils";
import { z } from "zod";
import { generateShotSpecFromPanel } from "@/lib/motionPlanner";
import { getVideoAdapter, updateSpecStatus } from "@/lib/videoAdapters";
import '@/lib/videoAdapters/localAdapter';
import '@/lib/videoAdapters/volcengineAdapter';

// =============================================================================
// Schema
// =============================================================================

const generateShotSchema = z.object({
    panelId: z.string().optional(),
    panelIds: z.array(z.string()).optional(),
    model: z.enum(['local-ffmpeg', 'volcengine-seedance', 'volcengine-seedance-pro']).optional(),
    skipInference: z.boolean().optional(),
}).refine(data => data.panelId || (data.panelIds && data.panelIds.length > 0), {
    message: "Either panelId or panelIds must be provided",
});

// =============================================================================
// POST /api/projects/[id]/shots/generate
// =============================================================================

/**
 * Generate video from ShotSpec for one or more panels
 *
 * Request body:
 * - panelId: string (single panel)
 * - panelIds: string[] (multiple panels)
 * - model: 'local-ffmpeg' | 'volcengine-seedance' | 'volcengine-seedance-pro' (optional)
 * - skipInference: boolean (skip AI motion inference, use rule-based)
 *
 * Response:
 * - results: Array<{ panelId, success, videoUrl?, taskId?, error? }>
 */
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const projectId = await getProjectId(params);
        const body = await request.json();
        const { panelId, panelIds, model, skipInference } = generateShotSchema.parse(body);

        // Get panel IDs to process
        const targetPanelIds = panelIds || (panelId ? [panelId] : []);

        // Fetch panels with project validation
        const panels = await prisma.panel.findMany({
            where: {
                id: { in: targetPanelIds },
                projectId,
            },
            orderBy: { order: 'asc' },
        });

        if (panels.length === 0) {
            return notFoundResponse("Panels");
        }

        // Validate all panels have images
        const panelsWithoutImages = panels.filter(p => !p.imageUrl && !p.cleanImageUrl);
        if (panelsWithoutImages.length > 0) {
            return badRequestResponse(
                `Panels without images: ${panelsWithoutImages.map(p => p.order).join(', ')}`
            );
        }

        // Process each panel
        const results: Array<{
            panelId: string;
            order: number;
            success: boolean;
            videoUrl?: string;
            taskId?: string;
            error?: string;
        }> = [];

        // Get the adapter once
        const selectedModel = model || 'local-ffmpeg';
        const adapter = getVideoAdapter(selectedModel);
        const capabilities = adapter.getCapabilities();

        for (let i = 0; i < panels.length; i++) {
            const panel = panels[i];

            try {
                // Get next panel for keyframe constraint (if supported)
                const nextPanel = panels[i + 1];
                const endImageUrl = capabilities.supportsKeyframeConstraint && nextPanel
                    ? (nextPanel.cleanImageUrl || nextPanel.imageUrl)
                    : undefined;

                // Generate ShotSpec - create a minimal panel object with required fields
                const panelForSpec = {
                    id: panel.id,
                    action: panel.action,
                    emotion: panel.emotion,
                    cameraType: panel.cameraType,
                    cameraMotion: panel.cameraMotion,
                    imageUrl: panel.imageUrl,
                    cleanImageUrl: panel.cleanImageUrl,
                    videoDuration: panel.videoDuration,
                    videoModel: selectedModel,
                };

                const shotSpec = await generateShotSpecFromPanel(
                    panelForSpec,
                    {
                        model: selectedModel,
                        skipInference,
                        endImageUrl: endImageUrl || undefined,
                    }
                );

                // Generate video using adapter
                const genResult = await adapter.generate(shotSpec);

                if (genResult.success) {
                    // Update panel with result
                    const updateData: Record<string, unknown> = {
                        motionPrompt: shotSpec.inputs.positivePrompt,
                        negativePrompt: shotSpec.inputs.negativePrompt,
                        shotSpecJson: JSON.stringify(updateSpecStatus(shotSpec, genResult)),
                    };

                    // If sync generation (local-ffmpeg), we have the URL immediately
                    if (genResult.assetUrl) {
                        updateData.videoUrl = genResult.assetUrl;
                        updateData.videoModel = selectedModel; // Only update model if we have the video
                    }

                    await prisma.panel.update({
                        where: { id: panel.id },
                        data: updateData,
                    });

                    // Create AsyncTask record for async tasks (Volcengine, etc.) or sync tasks (Local) to show in history
                    if (genResult.taskId && capabilities.asyncGeneration) {
                        await prisma.asyncTask.create({
                            data: {
                                projectId,
                                panelId: panel.id,
                                type: 'VIDEO_GENERATION',
                                externalId: genResult.taskId,
                                model: selectedModel,
                                status: 'RUNNING',
                                metadata: JSON.stringify({
                                    prompt: shotSpec.inputs.positivePrompt?.substring(0, 200),
                                }),
                            },
                        });
                    } else if (genResult.assetUrl) {
                        // For sync generation, create a completed task record
                        await prisma.asyncTask.create({
                            data: {
                                projectId,
                                panelId: panel.id,
                                type: 'VIDEO_GENERATION',
                                externalId: `local-${Date.now()}`,
                                model: selectedModel,
                                status: 'SUCCEEDED',
                                resultUrl: genResult.assetUrl,
                                metadata: JSON.stringify({
                                    prompt: shotSpec.inputs.positivePrompt?.substring(0, 200),
                                    duration: genResult.metadata?.duration
                                }),
                            },
                        });
                    }

                    results.push({
                        panelId: panel.id,
                        order: panel.order,
                        success: true,
                        videoUrl: genResult.assetUrl,
                        taskId: genResult.taskId,
                    });
                } else {
                    results.push({
                        panelId: panel.id,
                        order: panel.order,
                        success: false,
                        error: genResult.error,
                    });
                }

            } catch (error) {
                results.push({
                    panelId: panel.id,
                    order: panel.order,
                    success: false,
                    error: error instanceof Error ? error.message : 'Unknown error',
                });
            }
        }

        // Summary
        const successCount = results.filter(r => r.success).length;
        const failCount = results.filter(r => !r.success).length;

        return successResponse({
            results,
            summary: {
                total: results.length,
                success: successCount,
                failed: failCount,
                model: selectedModel,
                async: capabilities.asyncGeneration,
            },
            message: `Generated ${successCount}/${results.length} videos using ${selectedModel}`,
        });

    } catch (error) {
        return handleApiError(error, "generate shots");
    }
}
