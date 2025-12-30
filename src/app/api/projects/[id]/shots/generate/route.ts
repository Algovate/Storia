import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { getProjectId, handleApiError, successResponse, notFoundResponse, badRequestResponse } from "@/lib/apiUtils";
import { Panel } from "@prisma/client";
import { VideoShotSpec } from "@/types/shotSpec";
import { GenerationResult } from "@/lib/videoAdapters";
import { z } from "zod";
import { generateShotSpecFromPanel } from "@/lib/motionPlanner";
import { getVideoAdapter, updateSpecStatus } from "@/lib/videoAdapters";
import '@/lib/videoAdapters/localAdapter';
import '@/lib/videoAdapters/volcengineAdapter';
import { mixVideoForPanel } from "@/lib/videoMixing";

// =============================================================================
// Schema
// =============================================================================

const generateShotSchema = z.object({
    panelId: z.string().optional(),
    panelIds: z.array(z.string()).optional(),
    model: z.enum([
        'local-ffmpeg',
        'volcengine-seedance',
        'volcengine-seedance-1-5-pro',
        'volcengine-seedance-1-0-pro',
        'volcengine-seedance-pro-fast',
        'volcengine-seedance-pro',
        'volcengine-seedance-lite'
    ]).optional(),
    skipInference: z.boolean().optional(),
}).refine(data => data.panelId || (data.panelIds && data.panelIds.length > 0), {
    message: "Either panelId or panelIds must be provided",
});

// =============================================================================
// Helper Functions
// =============================================================================

/**
 * Transform Prisma Panel to PanelInput for Motion Planner
 */


/**
 * Transform Prisma Panel to PanelInput for Motion Planner
 */
function toPanelInput(panel: Panel, model: string, projectConfig?: any) {
    const soundSpec = panel.soundDesignSpec ? JSON.parse(panel.soundDesignSpec as string) : {};
    const enableModelAudio = soundSpec.enableModelAudio !== undefined
        ? soundSpec.enableModelAudio
        : (projectConfig?.enableModelAudio ?? false);

    return {
        id: panel.id,
        action: panel.action || "",
        emotion: panel.emotion || "",
        cameraType: panel.cameraType || "",
        cameraMotion: panel.cameraMotion || "",
        imageUrl: panel.imageUrl || "",
        videoDuration: panel.videoDuration || 4,
        videoModel: model,
        endImageUrl: panel.endImageUrl || null,
        enableModelAudio,
    };
}

/**
 * Create or update tasks and panel data based on generation result
 */
async function handleGenerationResult(
    projectId: string,
    panel: Panel,
    model: string,
    shotSpec: VideoShotSpec,
    genResult: GenerationResult,
    isAsync: boolean,
    chainMetadata?: any
) {
    const prompt = shotSpec.inputs.positivePrompt;

    // Default video URLs
    let videoUrl = genResult.assetUrl;
    let aiVideoUrl = genResult.assetUrl;

    // Perform Audio Mixing for Synchronous Results (Local FFmpeg)
    if (!isAsync && genResult.assetUrl) {
        // Use shared helper
        videoUrl = await mixVideoForPanel(projectId, panel.id, genResult.assetUrl);
        aiVideoUrl = genResult.assetUrl;
    }

    // 1. Update Panel Data
    const updateData: Record<string, unknown> = {
        motionPrompt: prompt,
        negativePrompt: shotSpec.inputs.negativePrompt,
        shotSpecJson: JSON.stringify(updateSpecStatus(shotSpec, genResult)),
    };

    if (videoUrl) {
        updateData.videoUrl = videoUrl;
        updateData.videoModel = model;
    }

    // Always update aiVideoUrl if we have a result (even if same as videoUrl for now)
    if (aiVideoUrl) {
        updateData.aiVideoUrl = aiVideoUrl;
    }

    await prisma.panel.update({
        where: { id: panel.id },
        data: updateData,
    });

    // 2. Create Task Record
    if (isAsync && genResult.taskId) {
        // Async task (e.g. Volcengine)
        await prisma.asyncTask.create({
            data: {
                projectId,
                panelId: panel.id,
                type: 'VIDEO_GENERATION',
                externalId: genResult.taskId,
                model: model,
                status: 'RUNNING',
                metadata: JSON.stringify({
                    prompt: prompt?.substring(0, 200),
                    chain: chainMetadata,
                }),
            },
        });
    } else if (videoUrl) {
        // Sync task completed (e.g. Local FFmpeg)
        await prisma.asyncTask.create({
            data: {
                projectId,
                panelId: panel.id,
                type: 'VIDEO_GENERATION',
                externalId: `local-${Date.now()}`,
                model: model,
                status: 'SUCCEEDED',
                resultUrl: videoUrl, // Use the MIXED video as the main result
                metadata: JSON.stringify({
                    prompt: prompt?.substring(0, 200),
                    duration: genResult.metadata?.duration,
                    aiVideoUrl: aiVideoUrl // Store raw URL in metadata too
                }),
            },
        });
    }
}

// =============================================================================
// POST /api/projects/[id]/shots/generate
// =============================================================================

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

        // Fetch project to get default config
        const project = await prisma.project.findUnique({
            where: { id: projectId },
            select: { videoGenerationConfig: true }
        });

        // Parse project config if it exists
        const projectVideoConfig = project?.videoGenerationConfig
            ? JSON.parse(project.videoGenerationConfig as string)
            : null;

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
        const panelsWithoutImages = panels.filter(p => !p.imageUrl);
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
                // Generate PanelInput first
                const panelInput = toPanelInput(panel, selectedModel, projectVideoConfig);

                // Check transition type: only "fade", "dissolve", "wipe" imply a smooth morph into next panel
                const isTransitionEnabled = ['fade', 'dissolve', 'wipe'].includes(panel.transitionType || 'cut');

                // Get end frame: prioritize panel's explicit endImageUrl.
                // Fallback to next panel's start frame ONLY if we are doing a smooth transition.
                const nextPanel = panels[i + 1];
                const endImageUrl = capabilities.supportsKeyframeConstraint
                    ? (panelInput.endImageUrl || (isTransitionEnabled && nextPanel ? nextPanel.imageUrl : undefined))
                    : undefined;

                // Generate ShotSpec
                const shotSpec = await generateShotSpecFromPanel(
                    panelInput,
                    {
                        model: selectedModel,
                        skipInference,
                        endImageUrl: endImageUrl || undefined,
                    }
                );

                const duration = panelInput.videoDuration || 4;
                const maxDuration = capabilities.maxDuration;

                console.log(`[ChainDebug] Panel ${panel.id}: duration=${duration}, maxDuration=${maxDuration}`);

                // Check if we need chaining (Duration > Max)
                let isChained = false;
                let chainMetadata = {};
                let currentSegmentShotSpec = shotSpec;

                if (duration > maxDuration && capabilities.supportsKeyframeConstraint) {
                    isChained = true;
                    const totalSegments = Math.ceil(duration / maxDuration);
                    console.log(`[ChainDebug] Will chain: totalSegments=${totalSegments}, segmentDuration=${maxDuration}`);

                    // For the FIRST segment:
                    // Duration is maxDuration
                    // End Frame is undefined (unless provided, but standard chain uses intermediate frames)
                    // If user provided an End Frame for the WHOLE shot, it should only apply to the LAST segment.
                    // But wait, if we chain, we generate seg 1 -> use last frame as start of seg 2.
                    // So seg 1 constraint is: Start=PanelImage, End=None
                    // Seg N constraint is: Start=Seg(N-1)LastFrame, End=PanelEndImage

                    // Modify spec for first segment
                    // ShotSpec parameters usually have 'duration'. We need to override it.
                    // Note: shotSpec generated above might already have the full duration (e.g. 20s).
                    // We must force it to maxDuration (10s) for the actual api call.
                    if (currentSegmentShotSpec.parameters) {
                        currentSegmentShotSpec = {
                            ...shotSpec,
                            parameters: {
                                ...shotSpec.parameters,
                                duration: maxDuration,
                            }
                        };
                        // Also remove end image constraint for first segment if it's not the only one
                        // (Actually we probably shouldn't pass endImage to generateShotSpecFromPanel if we are chaining,
                        // unless we are smart about it. But `generateShotSpecFromPanel` is simple.)
                        // Let's just trust `updateSpecWithChain` logic if we had it, or manually fix here.
                        if (currentSegmentShotSpec.inputs.endImage && totalSegments > 1) {
                            // First segment shouldn't have the final end frame constraint
                            // because the end frame is for t=20s, not t=10s.
                            // We need to shallow copy inputs to avoid mutating original spec
                            const newInputs = { ...currentSegmentShotSpec.inputs };
                            delete newInputs.endImage;
                            currentSegmentShotSpec.inputs = newInputs;
                        }
                    }

                    chainMetadata = {
                        isChain: true,
                        totalSegments,
                        currentSegment: 1,
                        segmentDuration: maxDuration,
                        targetDuration: duration,
                        finalEndImageUrl: endImageUrl, // Store the user's desired end frame for the last segment
                        segmentUrls: [] // To store accumulated video segments
                    };
                }

                // Generate video using adapter
                const genResult = await adapter.generate(currentSegmentShotSpec);

                if (genResult.success) {
                    await handleGenerationResult(
                        projectId,
                        panel,
                        selectedModel,
                        currentSegmentShotSpec,
                        genResult,
                        capabilities.asyncGeneration,
                        chainMetadata // Pass chain metadata
                    );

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
                console.error(`Error generating shot for panel ${panel.id}:`, error);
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
