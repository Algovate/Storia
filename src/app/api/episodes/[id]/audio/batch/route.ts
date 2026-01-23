import { NextRequest, NextResponse } from "next/server";
import { isAudioEnabled } from "@/lib/config/server";
import prisma from "@/lib/infra/db";
import { getEpisodeId, handleApiError, successResponse, notFoundResponse } from "@/lib/api/utils";
import { AsyncTaskStatus, AsyncTaskType } from "@prisma/client";

import { z } from "zod";
// =============================================================================
// Schema
// =============================================================================

const batchGenerateSchema = z.object({
    panelIds: z.array(z.string()).optional(), // If not provided, generate for all panels with dialogue/narration
    skipExisting: z.boolean().optional().default(true), // Skip panels that already have audio
});

// =============================================================================
// Types
// =============================================================================

interface BatchQueueResult {
    panelId: string;
    panelOrder: number;
    queued: boolean;
    reason?: string;
}

// =============================================================================
// POST /api/episodes/[id]/audio/batch
// =============================================================================

/**
 * Batch generate audio for multiple panels
 * 
 * Request body:
 * - panelIds?: string[] - Specific panels to generate (defaults to all with dialogue/narration)
 * - skipExisting?: boolean - Skip panels that already have audio (default: true)
 * 
 * Response:
 * - taskId: string
 * - queued: number
 * - skipped: number
 * - results: Array<{ panelId, panelOrder, queued, reason? }>
 */
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        // Check if audio features are enabled
        const audioEnabled = await isAudioEnabled();
        if (!audioEnabled) {
            return NextResponse.json(
                { error: "音频功能已禁用，请联系管理员" },
                { status: 403 }
            );
        }

        const episodeId = await getEpisodeId(params);
        const body = await request.json();
        const { panelIds, skipExisting } = batchGenerateSchema.parse(body);

        // Fetch episode with panels
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                panels: {
                    orderBy: { order: 'asc' },
                    select: {
                        id: true,
                        order: true,
                        dialogue: true,
                        narration: true,
                        audioUrl: true,
                        soundDesignSpec: true
                    }
                }
            }
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }

        // Filter panels to process
        let panelsToProcess = episode.panels;
        // ... (omitting lines for brevity in tool call if possible, but replace_file_content needs contiguous block. I will try to target specific blocks to avoid huge replacement)


        // If specific panel IDs provided, filter to those
        if (panelIds && panelIds.length > 0) {
            panelsToProcess = panelsToProcess.filter(p => panelIds.includes(p.id));
        }

        // Note: We process panels even if they don't have dialogue, 
        // to handle SFX/BGM only cases if requested via specific panelIds.
        // However, the original logic filtered by dialogue. 
        // We will keep the filter lenient if specific IDs are requested, 
        // but if generating ALL, maybe we should be careful. 
        // Actually, the UI usually selects specific panels or "all".
        // Let's iterate all elected panels.

        const queueResults: BatchQueueResult[] = [];

        for (const panel of panelsToProcess) {
            const hasSpeechContent = !!(panel.dialogue || panel.narration);
            const needsSpeech = hasSpeechContent && (!skipExisting || !panel.audioUrl);

            // Audio task is now strictly for Speech generation.
            // SFX generation is handled by the sound-design/generate endpoint.
            if (needsSpeech) {
                queueResults.push({
                    panelId: panel.id,
                    panelOrder: panel.order,
                    queued: true
                });
            } else {
                queueResults.push({
                    panelId: panel.id,
                    panelOrder: panel.order,
                    queued: false,
                    reason: hasSpeechContent && skipExisting && panel.audioUrl
                        ? "skipped_existing_audio"
                        : "no_audio_content"
                });
            }
        }

        const queuedPanels = queueResults.filter(r => r.queued);

        // Create batch identifier for grouping child tasks
        const { generateBatchId } = await import("@/lib/tasks/handlers/batchUtils");
        const batchId = queuedPanels.length > 0 ? generateBatchId() : null;

        let tasks: any[] = [];
        if (queuedPanels.length > 0) {
            const ttsEngine = (episode.ttsModel as string) || "volcengine";
            const model = ttsEngine === "volcengine" ? "volcengine-tts" : "gemini-tts";

            const panelsMap = new Map(panelsToProcess.map(p => [p.id, p]));

            const createdTasks = await prisma.$transaction(
                queuedPanels.map(item => {
                    const panel = panelsMap.get(item.panelId);
                    const text = (panel?.dialogue || panel?.narration || "").substring(0, 100);
                    const isNarration = !panel?.dialogue && !!panel?.narration;

                    return prisma.asyncTask.create({
                        data: {
                            episodeId,
                            panelId: item.panelId,
                            type: AsyncTaskType.AUDIO_GENERATION,
                            model,
                            status: AsyncTaskStatus.PENDING,
                            metadata: JSON.stringify({
                                batchId,
                                skipExisting,
                                total: queuedPanels.length,
                                text: text || undefined,
                                isNarration
                            })
                        }
                    });
                })
            );
            tasks = createdTasks;
        }

        const queuedCount = queuedPanels.length;
        const skippedCount = queueResults.filter(r => !r.queued).length;

        return successResponse({
            batchId,
            queued: queuedCount,
            skipped: skippedCount,
            tasks: tasks, // Return the created tasks
            results: queueResults,
            message: queuedCount > 0
                ? `Queued ${queuedCount} audio tasks`
                : "No panels queued"
        });

    } catch (error) {
        return handleApiError(error, "batch generate audio");
    }
}
