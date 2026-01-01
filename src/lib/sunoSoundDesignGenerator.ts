/**
 * Suno Sound Design Generator
 * Generates BGM and SFX from SoundDesignSpec using Suno API
 */

import { SunoAdapter } from "@/lib/musicAdapters/sunoAdapter";
import { buildBGMPrompt, buildSFXPrompt, extractProjectAudioStyle } from "@/lib/sunoPromptBuilder";
import { parseSoundDesignSpec } from "@/lib/soundDesign";
import { SoundEffectTrigger, SoundDesignSpec } from "@/types/project";
import { Project, Panel, Scene, AsyncTaskType } from "@prisma/client";
import prisma from "@/lib/db";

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
 * Helper: Create AsyncTask for Suno generation
 */
async function createSunoTask(
    panelId: string,
    projectId: string,
    taskType: AsyncTaskType,
    externalId: string,
    metadata: Record<string, unknown>
): Promise<string> {
    const task = await prisma.asyncTask.create({
        data: {
            projectId,
            panelId,
            type: taskType,
            externalId,
            model: 'suno',
            status: 'PENDING',
            metadata: JSON.stringify(metadata),
        },
    });
    return task.id;
}

/**
 * Helper: Generate audio and create tasks
 */
async function generateAudioAndCreateTasks(
    suno: SunoAdapter,
    panel: Panel,
    taskType: 'BGM' | 'SFX',
    prompt: string,
    metadata: Record<string, unknown>
): Promise<GenerationTask[]> {
    const tasks: GenerationTask[] = [];

    try {
        const results = await suno.generate(prompt, true, {
            model: SUNO_MODEL,
            customMode: SUNO_CUSTOM_MODE,
        });

        for (const result of results) {
            const taskId = await createSunoTask(
                panel.id,
                panel.projectId,
                taskType === 'BGM' ? AsyncTaskType.BGM_GENERATION : AsyncTaskType.SFX_GENERATION,
                result.id,
                metadata
            );

            tasks.push({
                id: taskId,
                type: taskType,
                panelId: panel.id,
                status: result.status === 'submitted' ? 'submitted' : 'processing',
                trackId: result.id,
            });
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
    }

    return tasks;
}

/**
 * Generate BGM and SFX from a single panel's SoundDesignSpec
 */
export async function generateFromSoundDesignSpec(
    panel: Panel & { scene?: Scene | null; project: Project },
    soundDesignSpec: SoundDesignSpec | string | null | undefined,
    apiKey: string
): Promise<GenerationResult> {
    const spec = parseSoundDesignSpec(soundDesignSpec);
    if (!spec) {
        return { tasks: [], bgmCount: 0, sfxCount: 0 };
    }

    const suno = new SunoAdapter(apiKey);
    const projectStyle = extractProjectAudioStyle(panel.project);
    const sceneMood = panel.scene?.mood || null;
    const tasks: GenerationTask[] = [];
    let hasUpdates = false;

    // Generate BGM if needed
    if (spec.bgm && spec.bgm.action === 'start' && !spec.bgm.trackId) {
        const prompt = buildBGMPrompt(spec.bgm, projectStyle, sceneMood);
        const bgmTasks = await generateAudioAndCreateTasks(
            suno,
            panel,
            'BGM',
            prompt,
            {
                prompt,
                mood: spec.bgm.mood,
                bpmRange: spec.bgm.bpmRange,
                projectStyle,
                sceneMood,
            }
        );
        tasks.push(...bgmTasks);

        // Update spec with the generated trackId
        if (bgmTasks.length > 0 && bgmTasks[0].trackId) {
            spec.bgm.trackId = bgmTasks[0].trackId;
            hasUpdates = true;
        }
    }

    // Generate SFX for each sound effect without trackId (as fallback when library doesn't have it)
    if (spec.soundEffects && Array.isArray(spec.soundEffects)) {
        for (const sfx of spec.soundEffects) {
            // If trackId exists (library file), skip generation.
            // If neither type nor description exists, we can't generate anything, so skip.
            if (sfx.trackId || (!sfx.type && !sfx.description)) continue;

            const trigger: SoundEffectTrigger = sfx;
            const prompt = buildSFXPrompt(trigger, projectStyle);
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
                    projectStyle,
                }
            );
            tasks.push(...sfxTasks);

            // Update spec with the generated trackId
            if (sfxTasks.length > 0 && sfxTasks[0].trackId) {
                sfx.trackId = sfxTasks[0].trackId;
                hasUpdates = true;
            }
        }
    }

    // Save updated spec to DB if changes occurred
    if (hasUpdates) {
        await prisma.panel.update({
            where: { id: panel.id },
            data: {
                soundDesignSpec: JSON.stringify(spec)
            }
        });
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
 * Generate BGM and SFX for all panels in a project
 */
export async function generateBatchFromProject(
    projectId: string,
    apiKey: string,
    options?: {
        generateBGM?: boolean;
        generateSFX?: boolean; // SFX generation as fallback when library doesn't have the sound effect
        panelIds?: string[];
    }
): Promise<GenerationResult> {
    const opts = { generateBGM: true, generateSFX: true, ...options };

    // Build query
    const whereClause: any = { projectId };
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
            project: {
                select: {
                    imageStyle: true,
                    comicMode: true,
                },
            },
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
                panel as Panel & { scene?: Scene | null; project: Project },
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
