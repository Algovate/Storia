import prisma from "@/lib/infra/db";
import { emitTaskUpdate, emitTaskComplete } from "@/lib/ws";
import { SunoAdapter } from "@/lib/adapters/music/sunoAdapter";
import { parseSoundDesignSpec, serializeSoundDesignSpec } from "@/lib/audio/soundDesign";
import { AsyncTaskType } from "@prisma/client";
import { SoundEffectTrigger } from "@/types/episode";
import path from "path";
import fs from "fs";

// ============================================================================
// Constants
// ============================================================================

const MUSIC_DIR = 'music';
const BGM_PREFIX = 'bgm_';
const SFX_PREFIX = 'sfx_';
const AUDIO_EXTENSION = '.mp3';

/**
 * Interface for Suno tasks
 */
interface SunoTaskContext {
    id: string;
    type: AsyncTaskType;
    externalId: string | null;
    panelId: string | null;
    episodeId: string;
    status: string;
    metadata: string | null;
}

const SUNO_STATUS_MAP: Record<string, { status: "PENDING" | "RUNNING" | "SUCCEEDED" | "FAILED"; progress?: number }> = {
    "submitted": { status: "RUNNING", progress: 25 },
    "processing": { status: "RUNNING", progress: 50 },
    "complete": { status: "SUCCEEDED", progress: 100 },
    "error": { status: "FAILED" },
};

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Get Suno status mapping
 */
function getSunoStatusMap() {
    return SUNO_STATUS_MAP;
}

/**
 * Get filename for Suno audio based on task type
 */
function getSunoAudioFilename(taskType: AsyncTaskType, externalId: string): string {
    const prefix = taskType === AsyncTaskType.BGM_GENERATION ? BGM_PREFIX : SFX_PREFIX;
    return `${prefix}${externalId}${AUDIO_EXTENSION}`;
}

/**
 * Update SFX trackId in soundEffects array
 */
function updateSFXTrackId(
    soundEffects: SoundEffectTrigger[],
    metadata: string | null,
    trackId: string
): void {
    let parsedMetadata: { type?: string; triggerTime?: number } = {};
    if (metadata) {
        try {
            parsedMetadata = JSON.parse(metadata) as { type?: string; triggerTime?: number };
        } catch {
            parsedMetadata = {};
        }
    }
    const sfxType = parsedMetadata.type;
    const triggerTime = parsedMetadata.triggerTime;

    if (typeof triggerTime === "number") {
        const matchingByTime = soundEffects.find(
            (s: SoundEffectTrigger) =>
                !s.trackId && Math.abs(s.triggerTime - triggerTime) < 0.01
        );
        if (matchingByTime) {
            matchingByTime.trackId = trackId;
            return;
        }
    }

    if (sfxType) {
        // Try to find SFX matching the type that doesn't have a trackId yet
        const matchingSfx = soundEffects.find(
            (s: SoundEffectTrigger) => s.type === sfxType && !s.trackId
        );
        if (matchingSfx) {
            matchingSfx.trackId = trackId;
            return;
        }
    }

    // Fallback: update the first one without trackId
    const sfxWithoutTrackId = soundEffects.find((s: SoundEffectTrigger) => !s.trackId);
    if (sfxWithoutTrackId) {
        sfxWithoutTrackId.trackId = trackId;
    }
}

/**
 * Download Suno audio and update panel's soundDesignSpec
 */
/**
 * Download Suno audio to local storage
 */
async function downloadAudioToLocal(
    suno: SunoAdapter,
    audioUrl: string,
    filename: string
): Promise<string> {
    const publicDir = path.join(process.cwd(), 'public', MUSIC_DIR);
    if (!fs.existsSync(publicDir)) {
        fs.mkdirSync(publicDir, { recursive: true });
    }

    const localPath = path.join(publicDir, filename);

    // Download if not exists
    if (!fs.existsSync(localPath)) {
        await suno.downloadAudio(audioUrl, localPath);
        console.log(`[TaskPoll] Downloaded audio: ${filename} -> ${localPath}`);
    } else {
        console.log(`[TaskPoll] Audio already exists: ${filename}, skipping download`);
    }

    return `/${MUSIC_DIR}/${filename}`;
}

/**
 * Handle successful Suno task completion
 */
async function handleSunoSuccess(
    suno: SunoAdapter,
    task: SunoTaskContext,
    audioUrl: string
): Promise<string> {
    try {
        if (!task.externalId) throw new Error("Missing externalId");

        // Determine filename: use contentHash if available, otherwise fallback to externalId
        let filename = getSunoAudioFilename(task.type, task.externalId);
        if (task.metadata) {
            try {
                const meta = JSON.parse(task.metadata);
                if (meta.contentHash) {
                    const prefix = task.type === AsyncTaskType.BGM_GENERATION ? BGM_PREFIX : SFX_PREFIX;
                    filename = `${prefix}${meta.contentHash}${AUDIO_EXTENSION}`;
                }
            } catch (e) {
                // Ignore parsing error
            }
        }

        const relativePath = await downloadAudioToLocal(suno, audioUrl, filename);

        // specific handling for panel-related tasks
        if (task.episodeId === "LIBRARY_SYSTEM" && task.metadata) {
            const metadata = JSON.parse(task.metadata);
            const { targetFilename, category } = metadata;

            if (targetFilename && category) {
                const libraryPath = path.join(process.cwd(), 'public/sfx', category, targetFilename);
                const libraryDir = path.dirname(libraryPath);

                if (!fs.existsSync(libraryDir)) fs.mkdirSync(libraryDir, { recursive: true });

                // Copy from the downloaded location (relativePath is typically /music/...)
                // relativePath is like "/music/sfx_xxx.mp3", mapped to public/music/...
                const relativePathNormalized = relativePath.startsWith("/")
                    ? relativePath.slice(1)
                    : relativePath;
                const sourcePath = path.join(process.cwd(), 'public', relativePathNormalized);

                try {
                    fs.copyFileSync(sourcePath, libraryPath);
                    console.log(`[TaskPoll] Installed library SFX: ${libraryPath}`);

                    // Cleanup source if we want, but keeping it in /music is fine as backup
                } catch (err) {
                    console.error(`[TaskPoll] Failed to install library SFX to ${libraryPath}`, err);
                }
            }
        } else if (task.panelId) {
            // Update panel's soundDesignSpec with trackId
            const panel = await prisma.panel.findUnique({
                where: { id: task.panelId },
                select: { soundDesignSpec: true },
            });

            if (panel) {
                const spec = parseSoundDesignSpec(panel.soundDesignSpec);
                const trackId = task.externalId;

                if (task.type === AsyncTaskType.BGM_GENERATION && spec?.bgm) {
                    spec.bgm.trackId = trackId;
                } else if (task.type === AsyncTaskType.SFX_GENERATION && spec?.soundEffects) {
                    updateSFXTrackId(spec.soundEffects, task.metadata, trackId);
                }

                // Update panel with new soundDesignSpec
                await prisma.panel.update({
                    where: { id: task.panelId },
                    data: {
                        soundDesignSpec: serializeSoundDesignSpec(spec),
                    },
                });

                console.log(`[TaskPoll] Updated panel ${task.panelId} soundDesignSpec with trackId: ${trackId}`);
            }
        }

        // Update resultUrl to local path in asyncTask
        await prisma.asyncTask.update({
            where: { id: task.id },
            data: { resultUrl: relativePath },
        });

        return relativePath;
    } catch (err) {
        console.error(`[TaskPoll] Failed to process success for task ${task.id}:`, err);
        return audioUrl;
    }
}

/**
 * Handle Suno API task polling and audio download
 */
export async function handleSunoTaskPoll(
    task: SunoTaskContext,
    episodeId: string
): Promise<{ taskId: string; status: string; error?: string; updated?: boolean } | null> {
    // Ensure externalId is not null (should be checked before calling this function)
    if (!task.externalId) {
        return { taskId: task.id, status: "error", error: "Task has no external ID" };
    }

    const externalId = task.externalId; // TypeScript now knows this is string (not null)

    try {
        const apiKey = process.env.SUNO_API_KEY;
        if (!apiKey) {
            return { taskId: task.id, status: "error", error: "Suno API key not configured" };
        }

        const suno = new SunoAdapter(apiKey);
        const statusResults = await suno.getStatus([externalId]);
        const statusResult = statusResults[0];

        if (!statusResult) {
            return { taskId: task.id, status: "error", error: "No status result from Suno API" };
        }

        if (statusResult.status === "error" && statusResult.error?.includes("HTTP 524")) {
            console.warn(`[TaskPoll] Suno status timeout (HTTP 524) for task ${task.id}; will retry later.`);
            return { taskId: task.id, status: "RUNNING" };
        }

        // Map Suno status to AsyncTask status
        const statusMap = getSunoStatusMap();

        const mapped = statusMap[statusResult.status] || { status: "RUNNING" as const };
        const newStatus = mapped.status;
        let resultUrl: string | null = statusResult.status === "complete" ? (statusResult.audio_url || null) : null;
        const error: string | null = statusResult.status === "error" ? (statusResult.error || "Suno generation failed") : null;

        // Update task in database
        if (newStatus !== task.status || resultUrl) {
            await prisma.asyncTask.update({
                where: { id: task.id },
                data: {
                    status: newStatus,
                    resultUrl,
                    error,
                    progress: mapped.progress,
                },
            });

            // If completed, download audio and update soundDesignSpec (or episode-level task)
            if (newStatus === "SUCCEEDED" && resultUrl) {
                resultUrl = await handleSunoSuccess(
                    suno,
                    task,
                    resultUrl
                );
            }

            // Emit WebSocket updates
            if (newStatus === "SUCCEEDED" || newStatus === "FAILED") {
                emitTaskComplete({
                    taskId: task.id,
                    episodeId,
                    panelId: task.panelId,
                    status: newStatus,
                    resultUrl: resultUrl || undefined,
                    error: error || undefined,
                });
            } else {
                emitTaskUpdate({
                    taskId: task.id,
                    episodeId,
                    panelId: task.panelId,
                    status: newStatus,
                    progress: mapped.progress,
                });
            }

            return { taskId: task.id, status: newStatus, error: error || undefined, updated: true };
        }

        return { taskId: task.id, status: "unchanged" };
    } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "Unknown error";
        return { taskId: task.id, status: "error", error: errorMessage };
    }
}
