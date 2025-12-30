import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { getProjectId, handleApiError, successResponse, notFoundResponse } from "@/lib/apiUtils";
import { parseSoundDesignSpec } from "@/lib/soundDesign";
import { emitTaskComplete, emitTaskUpdate } from "@/lib/socket";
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
// Helper Functions
// =============================================================================

function needsSfxOrBgm(soundDesignSpec: string | null): boolean {
    const spec = parseSoundDesignSpec(soundDesignSpec);
    if (!spec) return false;

    const needsBgm = !!spec.bgm && spec.bgm.action === "start" && !spec.bgm.trackId;
    const needsSfx = Array.isArray(spec.soundEffects) && spec.soundEffects.some(sfx => !sfx.trackId);

    return needsBgm || needsSfx;
}

// =============================================================================
// POST /api/projects/[id]/audio/batch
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
        const projectId = await getProjectId(params);
        const body = await request.json();
        const { panelIds, skipExisting } = batchGenerateSchema.parse(body);

        const apiKey = process.env.SUNO_API_KEY;

        // Fetch project with panels
        const project = await prisma.project.findUnique({
            where: { id: projectId },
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

        if (!project) {
            return notFoundResponse("Project");
        }

        // Filter panels to process
        let panelsToProcess = project.panels;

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
            const needsSfxBgm = !!apiKey && needsSfxOrBgm(panel.soundDesignSpec);

            if (needsSpeech || needsSfxBgm) {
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

        const parentTask = await prisma.asyncTask.create({
            data: {
                projectId,
                type: AsyncTaskType.AUDIO_GENERATION,
                status: queuedPanels.length > 0 ? AsyncTaskStatus.RUNNING : AsyncTaskStatus.SUCCEEDED,
                progress: queuedPanels.length > 0 ? 0 : 100,
                metadata: JSON.stringify({
                    batch: true,
                    total: queuedPanels.length,
                    skipExisting,
                    panelIds: panelIds || null
                })
            }
        });

        if (queuedPanels.length > 0) {
            const ttsEngine = (project.ttsModel as string) || "volcengine";
            const model = ttsEngine === "volcengine" ? "volcengine-tts" : "gemini-tts";

            await prisma.asyncTask.createMany({
                data: queuedPanels.map(panel => ({
                    projectId,
                    panelId: panel.panelId,
                    type: AsyncTaskType.AUDIO_GENERATION,
                    externalId: parentTask.id,
                    model,
                    status: AsyncTaskStatus.PENDING,
                    metadata: JSON.stringify({
                        skipExisting,
                    })
                }))
            });
        }

        emitTaskUpdate({
            projectId,
            taskId: parentTask.id,
            status: parentTask.status,
            progress: parentTask.progress ?? undefined
        });

        if (parentTask.status === AsyncTaskStatus.SUCCEEDED) {
            emitTaskComplete({
                projectId,
                taskId: parentTask.id,
                status: parentTask.status,
                progress: parentTask.progress ?? 100
            });
        }

        const queuedCount = queuedPanels.length;
        const skippedCount = queueResults.filter(r => !r.queued).length;

        return successResponse({
            taskId: parentTask.id,
            queued: queuedCount,
            skipped: skippedCount,
            results: queueResults,
            message: queuedCount > 0
                ? `Queued ${queuedCount} audio tasks`
                : "No panels queued"
        });

    } catch (error) {
        return handleApiError(error, "batch generate audio");
    }
}
