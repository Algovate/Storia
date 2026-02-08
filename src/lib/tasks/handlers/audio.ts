import prisma from "@/lib/infra/db";
import { AsyncTaskType, AsyncTaskStatus } from "@prisma/client";
import { generateFromSoundDesignSpec } from "@/lib/audio/sunoSoundDesignGenerator";
import { emitTaskUpdate } from "@/lib/ws";
import { parseBatchMetadata, updateBatchProgress } from "./batchUtils";
import { claimAsyncTask } from "@/lib/tasks/handlers/taskClaim";

interface TaskResult {
    taskId: string;
    status: string;
    error?: string;
    updated?: boolean;
}

function parseTaskMetadata(metadata?: string | null): {
    skipExisting?: boolean;
    batchId?: string;
    total?: number;
    generateSfx?: boolean;
    trackIds?: string[];
    forceRegenerate?: boolean;
} {
    const batchMeta = parseBatchMetadata(metadata);
    const parsed = metadata ? (() => {
        try {
            return JSON.parse(metadata) as { skipExisting?: boolean; generateSfx?: boolean; trackIds?: string[]; forceRegenerate?: boolean };
        } catch {
            return {};
        }
    })() : {};

    return {
        ...batchMeta,
        skipExisting: parsed.skipExisting,
        generateSfx: parsed.generateSfx,
        trackIds: parsed.trackIds,
        forceRegenerate: parsed.forceRegenerate,
    };
}

import path from "path";
import { parseSoundDesignSpec, serializeSoundDesignSpec } from "@/lib/audio/soundDesign";
import { ensureSpeechTracks } from "@/lib/audio/provisioning";
import { transformCharacters } from "@/lib/characters/utils";
import { generateSpeechWithDuration } from "@/lib/audio/generation";
import { mixAudioTracks } from "@/lib/audio/mixer";
import { SoundDesignSpec } from "@/types/episode";
import { normalizeTime } from "@/lib/audio/timelineUtils";

export async function handleAudioTaskExecution(task: {
    id: string;
    episodeId: string;
    panelId: string | null;
    metadata: string | null;
    externalId: string | null;
    status: string;
    updatedAt: Date;
}): Promise<TaskResult | null> {
    if (!task.panelId) {
        return { taskId: task.id, status: "skipped", error: "Missing panelId" };
    }
    if (task.status !== "PENDING" && task.status !== "RUNNING") return null;
    if (!(await claimAsyncTask(task))) return null;

    const metadata = parseTaskMetadata(task.metadata);
    const batchId = metadata.batchId || null;
    const batchTotal = metadata.total || 0;
    // Default to false to separate Speech and SFX generation
    const shouldGenerateSfx = !!metadata.generateSfx;

    if (task.status === "PENDING") {
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { status: AsyncTaskStatus.RUNNING, progress: 0 }
        }).catch(console.error);
    }

    emitTaskUpdate({
        episodeId: task.episodeId,
        taskId: task.id,
        panelId: task.panelId,
        status: AsyncTaskStatus.RUNNING,
        progress: 0,
    });

    let audioUrl: string | null = null;
    let speechResult: { promptText?: string } | null = null;
    let spec: SoundDesignSpec | null = null;

    try {
        const panel = await prisma.panel.findUnique({
            where: { id: task.panelId },
            include: {
                scene: true,
                episode: {
                    include: {
                        characters: {
                            include: {
                                defaultForm: true
                            }
                        }
                    }
                }
            }
        }) as any;

        if (!panel) {
            throw new Error("Panel not found");
        }

        spec = parseSoundDesignSpec(panel.soundDesignSpec);
        // spec might be null or outdated

        // Auto-upgrade to V2 if tracks are missing
        if (!spec || !spec.speechTracks || spec.speechTracks.length === 0) {
            // 1. Try to sync from Episode Audio Director Plan first (Source of Truth)
            const episodePlan = panel.episode?.audioDirectorPlan ?
                (typeof panel.episode.audioDirectorPlan === 'string'
                    ? JSON.parse(panel.episode.audioDirectorPlan)
                    : panel.episode.audioDirectorPlan)
                : null;

            if (episodePlan && episodePlan.speechTracks && Array.isArray(episodePlan.speechTracks)) {
                const planTracks = episodePlan.speechTracks.filter((t: any) => t.startPanelId === panel.id);
                if (planTracks.length > 0) {
                    spec = spec || {};
                    spec.speechTracks = planTracks;
                    // Preserve other spec fields if any
                    if (!spec.voiceLine) spec.voiceLine = {};
                }
            }

            // 2. If still no tracks, generate default ones (lazy init)
            if (!spec || !spec.speechTracks || spec.speechTracks.length === 0) {
                const provisioningCharacters = transformCharacters((panel.episode?.characters || []) as any);
                const panelForProvisioning = {
                    ...panel,
                    episode: panel.episode ? {
                        ...panel.episode,
                        characters: provisioningCharacters
                    } : null
                };

                const result = await ensureSpeechTracks(panelForProvisioning, panel.id);
                spec = result.spec;
            }
        }

        const hasV2Tracks = spec?.speechTracks && spec.speechTracks.length > 0;

        // --- V2 Logic: Multi-Track Generation ---
        if (spec) {
            const trackIds = metadata.trackIds;
            const forceRegenerate = metadata.forceRegenerate;

            // Check if requested tracks are missing from spec (e.g. ID mismatch) and try to sync from Plan
            if (trackIds && trackIds.length > 0 && spec.speechTracks) {
                const missingTrackIds = trackIds.filter(id => !spec!.speechTracks!.find(t => t.id === id));
                if (missingTrackIds.length > 0) {
                    console.log(`[AudioTask] Requested tracks ${missingTrackIds.join(', ')} missing from panel spec. Attempting sync from Episode Plan.`);
                    const episodePlan = panel.episode?.audioDirectorPlan ?
                        (typeof panel.episode.audioDirectorPlan === 'string'
                            ? JSON.parse(panel.episode.audioDirectorPlan)
                            : panel.episode.audioDirectorPlan)
                        : null;

                    if (episodePlan && episodePlan.speechTracks && Array.isArray(episodePlan.speechTracks)) {
                        const planTracks = episodePlan.speechTracks.filter((t: any) => t.startPanelId === panel.id);
                        if (planTracks.length > 0) {
                            // Merge strategy: Overwrite speechTracks with Plan's source of truth? 
                            // Or just add missing? 
                            // Safer to replace speechTracks if we suspect desync, as Plan is the editor source.
                            spec.speechTracks = planTracks;
                        }
                    }
                }
            }

            let pendingTracks = spec.speechTracks || [];

            if (trackIds && trackIds.length > 0) {
                pendingTracks = pendingTracks.filter(t => trackIds.includes(t.id));
            } else if (!forceRegenerate) {
                pendingTracks = pendingTracks.filter(t => t.status === 'pending' || !t.audioUrl);
            }
            // If forceRegenerate is true and no trackIds, we process ALL tracks (pendingTracks remains as all tracks)
            // If trackIds are present, we processed only those, regardless of status (implicit force for those specific tracks if they were already done? or should we check status?
            // Usually if ID is sent, we want to regen it.

            // Refined logic matching service:
            pendingTracks = spec.speechTracks!.filter(t => {
                if (trackIds && trackIds.length > 0) {
                    if (!trackIds.includes(t.id)) return false;
                    // If specifically requested, generate it!
                    return true;
                }
                if (forceRegenerate) return true;
                return t.status === 'pending' || !t.audioUrl;
            });

            let tracksUpdated = false;

            if (pendingTracks.length > 0) {
                const { getStorageAudioPath } = await import("@/lib/config/server");
                const audioStoragePath = getStorageAudioPath();
                const outputDir = `${audioStoragePath}/${panel.id.substring(0, 8)}`;

                // Process sequentially to be safe with rate limits, or Promise.all if confident
                // Using Promise.all for now
                await Promise.all(pendingTracks.map(async (track) => {
                    try {
                        const outputFilename = `track_${panel.id}_${track.id}_${Date.now()}.mp3`;
                        // Generate
                        // Override voice config for Narration if global config exists
                        let effectiveVoiceConfig = track.voiceConfig;
                        if (track.type === 'narration') {
                            console.log(`[AudioTask] 🔍 Processing narration track ${track.id}. Current voice: ${track.voiceConfig.voiceId}`);
                            if (panel.episode?.narratorVoiceConfig) {
                                try {
                                    console.log(`[AudioTask] 📄 Found panel.episode.narratorVoiceConfig:`, panel.episode.narratorVoiceConfig);
                                    const globalNarratorConfig = typeof panel.episode.narratorVoiceConfig === 'string'
                                        ? JSON.parse(panel.episode.narratorVoiceConfig)
                                        : panel.episode.narratorVoiceConfig;

                                    if (globalNarratorConfig && globalNarratorConfig.voiceId) {
                                        console.log(`[AudioTask] ✅ Applying global narrator override: ${globalNarratorConfig.voiceId}`);
                                        effectiveVoiceConfig = {
                                            ...effectiveVoiceConfig,
                                            ...globalNarratorConfig,
                                            // Keep original speed/emotion if not in global? Or override all?
                                            // Requirement: "new generated narration is still old voice". Voice ID is key.
                                            voiceId: globalNarratorConfig.voiceId
                                        };
                                    } else {
                                        console.log(`[AudioTask] ⚠️ Global narrator config parsed but missing voiceId.`);
                                    }
                                } catch (e) {
                                    console.warn("[AudioTask] ❌ Failed to parse global narrator config", e);
                                }
                            } else {
                                console.log(`[AudioTask] ℹ️ No global narratorVoiceConfig found on episode.`);
                            }
                        }

                        const result = await generateSpeechWithDuration(
                            track.text,
                            effectiveVoiceConfig,
                            outputFilename,
                            outputDir,
                            track.emotion,
                            undefined,
                            undefined,
                            undefined,
                            spec!.bgm?.mood,
                            track.type === 'narration'
                        );

                        track.audioUrl = result.audioUrl;
                        track.duration = result.durationMs ? result.durationMs / 1000 : track.duration;
                        track.status = 'success';
                        tracksUpdated = true;
                    } catch (e) {
                        console.error(`[AudioTask] Failed track ${track.id}:`, e);
                        track.status = 'failed';
                    }
                }));
            } else {
                // Even if no pending tracks, we might need to remix if audioUrl is missing but tracks exist
                tracksUpdated = true;
            }

            if (tracksUpdated) {
                // Create Master Mix
                const successfulTracks = spec.speechTracks!.filter(t => t.audioUrl && t.status === 'success');
                if (successfulTracks.length > 0) {
                    const layers = successfulTracks.map(t => ({
                        filePath: path.join(process.cwd(), 'public', t.audioUrl!.replace(/^\//, '')),
                        startTime: normalizeTime(t.startTime)
                    }));

                    const mixFilename = `panel_mix_${panel.id}_${Date.now()}.mp3`;
                    const { getStorageAudioPath } = await import("@/lib/config/server");
                    const audioStoragePath = getStorageAudioPath();
                    const mixDir = `${audioStoragePath}/${panel.id.substring(0, 8)}`;

                    try {
                        const mixUrl = await mixAudioTracks(
                            layers,
                            mixFilename,
                            mixDir
                        );
                        audioUrl = mixUrl;
                        speechResult = { promptText: "Multi-track mix" };
                    } catch (err) {
                        console.error("[AudioTask] Mixing failed:", err);
                        // Fallback? Use first track? Or just leave null?
                    }
                }
            }
        }

        // --- SFX Generation (Shared) ---
        const apiKey = process.env.SUNO_API_KEY;
        if (apiKey && shouldGenerateSfx) {
            // ... existing sfx logic ...
            try {
                const sfxResult = await generateFromSoundDesignSpec(
                    panel,
                    panel.soundDesignSpec,
                    apiKey
                );
                if (sfxResult.bgmCount > 0 || sfxResult.sfxCount > 0) {
                    console.log(`[BatchAudio] Created ${sfxResult.sfxCount} SFX and ${sfxResult.bgmCount} BGM tasks`);
                }
            } catch (error) {
                console.error(`[BatchAudio] SFX error:`, error);
            }
        }

        // --- Save Updates ---
        const updateData: Record<string, unknown> = {
            audioUrl: audioUrl || undefined,
        };

        if (speechResult?.promptText) {
            updateData.audioPrompt = speechResult.promptText;
        }

        if (spec && hasV2Tracks) {
            updateData.soundDesignSpec = serializeSoundDesignSpec(spec);
        }

        if (audioUrl || (spec && hasV2Tracks)) {
            await prisma.panel.update({
                where: { id: task.panelId },
                data: updateData
            });
            console.log(`[AudioTask] Updated panel ${task.panelId} audioUrl: ${audioUrl}`);
        }

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: AsyncTaskStatus.SUCCEEDED,
                progress: 100,
                resultUrl: audioUrl || undefined,
            }
        });

        emitTaskUpdate({
            episodeId: task.episodeId,
            taskId: task.id,
            panelId: task.panelId,
            status: AsyncTaskStatus.SUCCEEDED,
            progress: 100,
            resultUrl: audioUrl || undefined,
        });

        if (batchId && batchTotal > 0) {
            await updateBatchProgress(
                task.episodeId,
                batchId,
                AsyncTaskType.AUDIO_GENERATION,
                batchTotal,
                "audio"
            );
        }

        return { taskId: task.id, status: "SUCCEEDED", updated: true };
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Unknown error";

        await prisma.asyncTask.update({
            where: { id: task.id },
            data: {
                status: AsyncTaskStatus.FAILED,
                progress: 100,
                error: errorMessage,
            }
        }).catch(console.error);

        emitTaskUpdate({
            episodeId: task.episodeId,
            taskId: task.id,
            panelId: task.panelId,
            status: AsyncTaskStatus.FAILED,
            progress: 100,
            error: errorMessage,
        });

        if (batchId && batchTotal > 0) {
            await updateBatchProgress(
                task.episodeId,
                batchId,
                AsyncTaskType.AUDIO_GENERATION,
                batchTotal,
                "audio"
            );
        }

        return { taskId: task.id, status: "FAILED", error: errorMessage, updated: true };
    }
}
