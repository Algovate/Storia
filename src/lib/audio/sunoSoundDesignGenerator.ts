/**
 * Suno Sound Design Generator
 * Generates BGM and SFX from SoundDesignSpec using Suno API
 */

import { SunoAdapter } from "@/lib/adapters/music/sunoAdapter";
import { buildBGMPrompt, buildSFXPrompt, extractEpisodeAudioStyle } from "@/lib/audio/sunoPromptBuilder";
import { parseSoundDesignSpec } from "@/lib/audio/soundDesign";
import { SoundEffectTrigger, SoundDesignSpec } from "@/types/episode";
import { Episode, Panel, Scene, AsyncTaskType, Prisma } from "@prisma/client";
import prisma from "@/lib/infra/db";
import crypto from "crypto";
import fs from "fs";
import path from "path";

const MUSIC_DIR = 'music';
const BGM_PREFIX = 'bgm_';
const SFX_PREFIX = 'sfx_';
const AUDIO_EXTENSION = '.mp3';

async function logAudioAudit(
    episodeId: string,
    panelId: string,
    type: "BGM" | "SFX",
    action: string,
    prompt: string,
    output: any,
    metadata?: any
) {
    try {
        // Extract durationMs if present
        const durationMs = metadata?.durationMs as number | undefined;
        if (!durationMs) {
            const { logDirectorAudit } = await import("@/lib/audit/directorAudit");
            logDirectorAudit({
                episodeId,
                panelId,
                type: "audio_director",
                action,
                input: prompt,
                output,
                metadata: { ...metadata, audioType: type }
            });
            return;
        }

        const startTime = performance.now() - durationMs;
        const { audioAudit } = await import("@/lib/audit/auditHelper");
        const { durationMs: _unused, ...restMetadata } = metadata || {};
        audioAudit.log(action, episodeId, startTime, prompt, output, { ...restMetadata, audioType: type }, panelId);
    } catch (e) {
        console.warn("Failed to log audio audit", e);
    }
}

export interface GenerationTask {
    id: string;
    type: 'BGM' | 'SFX';
    panelId: string;
    status: 'submitted' | 'processing' | 'complete' | 'error';
    trackId?: string;
    error?: string;
}

export interface GenerationResult {
    tasks: GenerationTask[];
    bgmCount: number;
    sfxCount: number;
}

// Constants
const SUNO_MODEL = "V4_5ALL";
const SUNO_CUSTOM_MODE = true;

/**
 * Helper: Compute content hash for caching
 */
function computeContentHash(content: string): string {
    return crypto.createHash('sha256').update(content).digest('hex');
}

/**
 * Helper: Check if audio file exists in cache
 */
function checkCache(hash: string, type: 'BGM' | 'SFX'): boolean {
    const prefix = type === 'BGM' ? BGM_PREFIX : SFX_PREFIX;
    const filename = `${prefix}${hash}${AUDIO_EXTENSION}`;
    const filePath = path.join(process.cwd(), 'public', MUSIC_DIR, filename);
    return fs.existsSync(filePath);
}

/**
 * Helper: Create AsyncTask for Suno generation
 */
async function createSunoTask(
    panelId: string,
    episodeId: string,
    taskType: AsyncTaskType,
    externalId: string,
    metadata: Record<string, unknown>,
    status: 'PENDING' | 'SUCCEEDED' = 'PENDING',
    resultUrl?: string
): Promise<string> {
    const data = {
        episodeId,
        panelId,
        type: taskType,
        externalId,
        model: 'suno',
        status,
        metadata: JSON.stringify(metadata),
        resultUrl: undefined as string | undefined,
        progress: undefined as number | undefined,
    };

    if (resultUrl) {
        data.resultUrl = resultUrl;
        data.progress = 100;
    }

    const task = await prisma.asyncTask.create({ data });
    return task.id;
}

async function generateAudioAndCreateTasks(
    suno: SunoAdapter,
    panel: Panel,
    taskType: 'BGM' | 'SFX',
    prompt: string,
    metadata: Record<string, unknown>
): Promise<GenerationTask[]> {
    const tasks: GenerationTask[] = [];

    // 1. Compute Hash
    // We include prompt + relevant metadata in hash to ensure uniqueness for params
    const hashContent = JSON.stringify({
        prompt,
        model: SUNO_MODEL,
        customMode: SUNO_CUSTOM_MODE,
        // Include specific params from metadata if they affect generation
        mood: (metadata as any).mood,
        bpmRange: (metadata as any).bpmRange,
        intensity: (metadata as any).intensity,
    });
    const contentHash = computeContentHash(hashContent);

    // 2. Check Cache
    if (checkCache(contentHash, taskType)) {
        console.log(`[SunoGenerator] Cache hit for ${taskType} (hash: ${contentHash})`);

        const prefix = taskType === 'BGM' ? BGM_PREFIX : SFX_PREFIX;
        const filename = `${prefix}${contentHash}${AUDIO_EXTENSION}`;
        const resultUrl = `/${MUSIC_DIR}/${filename}`;

        const taskId = await createSunoTask(
            panel.id,
            panel.episodeId,
            taskType === 'BGM' ? AsyncTaskType.BGM_GENERATION : AsyncTaskType.SFX_GENERATION,
            `cache-${contentHash}`, // Fake ID for cached items
            { ...metadata, contentHash, cached: true },
            'SUCCEEDED',
            resultUrl
        );

        tasks.push({
            id: taskId,
            type: taskType,
            panelId: panel.id,
            status: 'complete',
            trackId: `cache-${contentHash}`,
        });

        // Log audit for cache hit
        await logAudioAudit(
            panel.episodeId,
            panel.id,
            taskType,
            "generate_audio_cache_hit",
            prompt,
            { resultUrl, cached: true },
            { contentHash }
        );

        return tasks;
    }

    // 3. Generate if not cached
    const startTime = Date.now();
    try {
        const results = await suno.generate(prompt, true, {
            model: SUNO_MODEL,
            customMode: SUNO_CUSTOM_MODE,
        });

        const successfulTasks: Array<typeof tasks[0]> = [];

        for (const result of results) {
            const taskId = await createSunoTask(
                panel.id,
                panel.episodeId,
                taskType === 'BGM' ? AsyncTaskType.BGM_GENERATION : AsyncTaskType.SFX_GENERATION,
                result.id,
                { ...metadata, contentHash } // Pass hash to allow storage to rename it
            );

            const genTask = {
                id: taskId,
                type: taskType,
                panelId: panel.id,
                status: (result.status === 'submitted' ? 'submitted' : 'processing') as "submitted" | "processing" | "complete" | "error",
                trackId: result.id,
            };
            tasks.push(genTask);
            successfulTasks.push(genTask);
        }

        if (successfulTasks.length > 0) {
            await logAudioAudit(
                panel.episodeId,
                panel.id,
                taskType,
                "generate_audio_submitted",
                prompt,
                { taskIds: successfulTasks.map(t => t.id) },
                { durationMs: Date.now() - startTime, contentHash, model: SUNO_MODEL }
            );
        }
    } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        console.error(`[SunoGenerator] Failed to generate ${taskType} for panel ${panel.id}:`, errorMessage);
        tasks.push({
            id: `error-${Date.now()}`,
            type: taskType,
            panelId: panel.id,
            status: 'error',
            error: errorMessage,
        });

        // Log audit for error
        await logAudioAudit(
            panel.episodeId,
            panel.id,
            taskType,
            "generate_audio_failed",
            prompt,
            { error: error instanceof Error ? error.message : String(error) },
            { durationMs: Date.now() - startTime, contentHash, model: SUNO_MODEL }
        );
    }

    return tasks;
}

/**
 * Generate BGM and SFX from a single panel's SoundDesignSpec
 */
export async function generateFromSoundDesignSpec(
    panel: Panel & { scene?: Scene | null; episode: Episode },
    soundDesignSpec: SoundDesignSpec | string | null | undefined,
    apiKey: string
): Promise<GenerationResult> {
    const spec = parseSoundDesignSpec(soundDesignSpec);
    if (!spec) {
        return { tasks: [], bgmCount: 0, sfxCount: 0 };
    }

    const suno = new SunoAdapter(apiKey);
    const episodeStyle = extractEpisodeAudioStyle(panel.episode as Episode);
    const sceneMood = panel.scene?.mood || null;
    const tasks: GenerationTask[] = [];

    // Generate BGM if needed
    if (spec.bgm && spec.bgm.action === 'start' && !spec.bgm.trackId) {
        const prompt = buildBGMPrompt(spec.bgm, episodeStyle, sceneMood);
        const bgmTasks = await generateAudioAndCreateTasks(
            suno,
            panel,
            'BGM',
            prompt,
            {
                prompt,
                mood: spec.bgm.mood,
                bpmRange: spec.bgm.bpmRange,
                episodeStyle,
                sceneMood,
            }
        );
        tasks.push(...bgmTasks);

    }

    // Generate SFX for each sound effect without trackId (as fallback when library doesn't have it)
    if (spec.soundEffects && Array.isArray(spec.soundEffects)) {
        for (const sfx of spec.soundEffects) {
            // If trackId exists (library file), skip generation.
            // If neither type nor description exists, we can't generate anything, so skip.
            if (sfx.trackId || (!sfx.type && !sfx.description)) continue;

            const trigger: SoundEffectTrigger = sfx;
            const prompt = buildSFXPrompt(trigger, episodeStyle);
            const sfxTasks = await generateAudioAndCreateTasks(
                suno,
                panel,
                'SFX',
                prompt,
                {
                    prompt,
                    type: trigger.type,
                    intensity: trigger.intensity,
                    triggerTime: trigger.triggerTime,
                    episodeStyle,
                }
            );
            tasks.push(...sfxTasks);

        }
    }

    return {
        tasks,
        bgmCount: tasks.filter(t => t.type === 'BGM').length,
        sfxCount: tasks.filter(t => t.type === 'SFX').length,
    };
}

/**
 * Helper: Check if panel needs audio generation
 * SFX generation is used as fallback when library doesn't have the sound effect
 */
function needsAudioGeneration(
    spec: ReturnType<typeof parseSoundDesignSpec>,
    options: { generateBGM?: boolean; generateSFX?: boolean }
): { needsBGM: boolean; needsSFX: boolean } {
    const needsBGM = options.generateBGM !== false &&
        !!spec?.bgm &&
        spec.bgm.action === 'start' &&
        !spec.bgm.trackId;

    // SFX generation as fallback when trackId is missing (library doesn't have it)
    const needsSFX = options.generateSFX !== false &&
        !!spec?.soundEffects &&
        Array.isArray(spec.soundEffects) &&
        spec.soundEffects.some(sfx => !sfx.trackId);

    return { needsBGM, needsSFX };
}

/**
 * Generate BGM and SFX for all panels in an episode
 */
export async function generateBatchFromEpisode(
    episodeId: string,
    apiKey: string,
    options?: {
        generateBGM?: boolean;
        generateSFX?: boolean; // SFX generation as fallback when library doesn't have the sound effect
        panelIds?: string[];
    }
): Promise<GenerationResult> {
    const opts = { generateBGM: true, generateSFX: true, ...options };

    // Build query
    const whereClause: Prisma.PanelWhereInput = { episodeId };
    if (opts.panelIds && opts.panelIds.length > 0) {
        whereClause.id = { in: opts.panelIds };
    }

    // Fetch all panels with their sound design specs
    const panels = await prisma.panel.findMany({
        where: whereClause,
        include: {
            scene: {
                select: {
                    mood: true,
                },
            },
            episode: true,
        },
        orderBy: { order: 'asc' },
    });

    const allTasks: GenerationTask[] = [];

    // Process panels in parallel for better performance
    const panelPromises = panels.map(async (panel) => {
        const spec = parseSoundDesignSpec(panel.soundDesignSpec);
        if (!spec) return [];

        const { needsBGM, needsSFX } = needsAudioGeneration(spec, opts);

        // Only generate if needed
        if (needsBGM || needsSFX) {
            const result = await generateFromSoundDesignSpec(
                panel as Panel & { scene?: Scene | null; episode: Episode },
                spec,
                apiKey
            );
            return result.tasks;
        }

        return [];
    });

    const taskArrays = await Promise.all(panelPromises);
    allTasks.push(...taskArrays.flat());

    return {
        tasks: allTasks,
        bgmCount: allTasks.filter(t => t.type === 'BGM').length,
        sfxCount: allTasks.filter(t => t.type === 'SFX').length,
    };
}
