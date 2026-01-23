import { NextRequest, NextResponse } from "next/server";
import { isAudioEnabled } from "@/lib/config/server";
import prisma from "@/lib/infra/db";
import { EpisodeBGMConfig } from "@/types/episode";
import { SunoAdapter } from "@/lib/adapters/music/sunoAdapter";
import { buildBGMPrompt } from "@/lib/audio/sunoPromptBuilder";
import { extractEpisodeAudioStyle } from "@/lib/audio/sunoPromptBuilder";
import { getBPMRangeForMood } from "@/lib/audio/soundDesign";
import { AsyncTaskType } from "@prisma/client";
import { emitTaskUpdate } from "@/lib/ws";

// Helper: Parse bgmConfig from episode
function parseBGMConfig(config: string | null): EpisodeBGMConfig | null {
    if (!config) return null;
    try {
        return JSON.parse(config) as EpisodeBGMConfig;
    } catch {
        return null;
    }
}

// Helper: Get default BGM config
function getDefaultBGMConfig(): EpisodeBGMConfig {
    return {
        enabled: true,
        source: 'generated',
        volume: 0.3,
        fadeInDuration: 2,
        fadeOutDuration: 3,
        loopEnabled: true,
        duckingEnabled: true,
        duckingAmount: 0.4,
    };
}

/**
 * GET /api/episodes/[id]/bgm
 * Get episode BGM configuration and status
 */
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: episodeId } = await params;

        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            select: {
                id: true,
                bgmConfig: true,
                representationType: true,
                stylePreset: true,
                styleDetail: true,
            },
        });

        if (!episode) {
            return NextResponse.json({ error: "Episode not found" }, { status: 404 });
        }

        const bgmConfig = parseBGMConfig(episode.bgmConfig);

        // Check generation status if there's a task ID
        let generationStatus = null;
        let audioUrl = null;

        if (bgmConfig?.generationTaskId) {
            const task = await prisma.asyncTask.findFirst({
                where: {
                    externalId: bgmConfig.generationTaskId,
                    type: AsyncTaskType.BGM_GENERATION,
                },
                select: {
                    status: true,
                    resultUrl: true,
                    error: true,
                },
            });

            if (task) {
                generationStatus = task.status;
                audioUrl = task.resultUrl;
            }
        }

        // If we have a trackId, try to get the audio URL
        if (bgmConfig?.trackId && !audioUrl) {
            const task = await prisma.asyncTask.findFirst({
                where: {
                    externalId: bgmConfig.trackId,
                    status: 'SUCCEEDED',
                },
                select: { resultUrl: true },
            });
            if (task) {
                audioUrl = task.resultUrl;
            }
        }

        return NextResponse.json({
            bgmConfig: bgmConfig || getDefaultBGMConfig(),
            generationStatus,
            audioUrl,
            episodeStyle: extractEpisodeAudioStyle({
                representationType: episode.representationType,
                stylePreset: episode.stylePreset,
                styleDetail: episode.styleDetail,
            }),
        });
    } catch (error) {
        console.error("[BGM API] GET error:", error);
        return NextResponse.json({ error: "Failed to get BGM config" }, { status: 500 });
    }
}

/**
 * PUT /api/episodes/[id]/bgm
 * Update episode BGM configuration
 */
export async function PUT(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: episodeId } = await params;
        const updates = await request.json() as Partial<EpisodeBGMConfig>;

        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            select: { bgmConfig: true },
        });

        if (!episode) {
            return NextResponse.json({ error: "Episode not found" }, { status: 404 });
        }

        // Merge with existing config
        const existingConfig = parseBGMConfig(episode.bgmConfig) || getDefaultBGMConfig();
        const newConfig: EpisodeBGMConfig = {
            ...existingConfig,
            ...updates,
        };

        await prisma.episode.update({
            where: { id: episodeId },
            data: {
                bgmConfig: JSON.stringify(newConfig),
            },
        });

        return NextResponse.json({ bgmConfig: newConfig });
    } catch (error) {
        console.error("[BGM API] PUT error:", error);
        return NextResponse.json({ error: "Failed to update BGM config" }, { status: 500 });
    }
}

/**
 * POST /api/episodes/[id]/bgm
 * Generate new BGM using Suno API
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

        const { id: episodeId } = await params;
        const { mood } = await request.json() as { mood?: string };

        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            select: {
                id: true,
                bgmConfig: true,
                representationType: true,
                stylePreset: true,
                styleDetail: true,
            },
        });

        if (!episode) {
            return NextResponse.json({ error: "Episode not found" }, { status: 404 });
        }

        // Get API key
        const sunoApiKey = process.env.SUNO_API_KEY;
        if (!sunoApiKey) {
            return NextResponse.json({ error: "Suno API key not configured" }, { status: 500 });
        }

        // Parse existing config or create default
        const existingConfig = parseBGMConfig(episode.bgmConfig) || getDefaultBGMConfig();
        const bgmMood = mood || existingConfig.mood || 'calm';

        // Build prompt
        const episodeStyle = extractEpisodeAudioStyle({
            representationType: episode.representationType,
            stylePreset: episode.stylePreset,
            styleDetail: episode.styleDetail,
        });

        const bgmPlan = {
            mood: bgmMood,
            bpmRange: getBPMRangeForMood(bgmMood),
        };

        const prompt = buildBGMPrompt(bgmPlan, episodeStyle, null);

        // Generate using Suno
        const suno = new SunoAdapter(sunoApiKey);
        const results = await suno.generate(prompt, true, {
            model: "V4_5ALL",
            customMode: true,
        });

        if (results.length === 0 || !results[0].id) {
            return NextResponse.json({ error: "BGM generation failed" }, { status: 500 });
        }

        const taskId = results[0].id;

        // Create async task for tracking
        const asyncTask = await prisma.asyncTask.create({
            data: {
                episodeId,
                type: AsyncTaskType.BGM_GENERATION,
                externalId: taskId,
                model: 'suno',
                status: 'PENDING',
                metadata: JSON.stringify({
                    prompt,
                    mood: bgmMood,
                    episodeLevel: true,
                }),
            },
        });

        emitTaskUpdate({
            taskId: asyncTask.id,
            episodeId,
            panelId: null,
            status: asyncTask.status,
            progress: asyncTask.progress ?? undefined,
        });

        // Update episode BGM config
        const newConfig: EpisodeBGMConfig = {
            ...existingConfig,
            source: 'generated',
            mood: bgmMood,
            style: episodeStyle,
            generationTaskId: taskId,
            trackId: taskId,
        };

        await prisma.episode.update({
            where: { id: episodeId },
            data: {
                bgmConfig: JSON.stringify(newConfig),
            },
        });

        return NextResponse.json({
            success: true,
            taskId,
            bgmConfig: newConfig,
        });
    } catch (error) {
        console.error("[BGM API] POST error:", error);
        return NextResponse.json({ error: "Failed to generate BGM" }, { status: 500 });
    }
}
