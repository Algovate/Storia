import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { ProjectBGMConfig } from "@/types/project";
import { SunoAdapter } from "@/lib/musicAdapters/sunoAdapter";
import { buildBGMPrompt } from "@/lib/sunoPromptBuilder";
import { extractProjectAudioStyle } from "@/lib/sunoPromptBuilder";
import { getBPMRangeForMood } from "@/lib/soundDesign";
import { AsyncTaskType } from "@prisma/client";
import { emitTaskUpdate } from "@/lib/socket";

// Helper: Parse bgmConfig from project
function parseBGMConfig(config: string | null): ProjectBGMConfig | null {
    if (!config) return null;
    try {
        return JSON.parse(config) as ProjectBGMConfig;
    } catch {
        return null;
    }
}

// Helper: Get default BGM config
function getDefaultBGMConfig(): ProjectBGMConfig {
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
 * GET /api/projects/[id]/bgm
 * Get project BGM configuration and status
 */
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: projectId } = await params;

        const project = await prisma.project.findUnique({
            where: { id: projectId },
            select: {
                id: true,
                bgmConfig: true,
                imageStyle: true,
                comicMode: true,
            },
        });

        if (!project) {
            return NextResponse.json({ error: "Project not found" }, { status: 404 });
        }

        const bgmConfig = parseBGMConfig(project.bgmConfig);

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
            projectStyle: extractProjectAudioStyle({
                imageStyle: project.imageStyle,
                comicMode: project.comicMode,
            }),
        });
    } catch (error) {
        console.error("[BGM API] GET error:", error);
        return NextResponse.json({ error: "Failed to get BGM config" }, { status: 500 });
    }
}

/**
 * PUT /api/projects/[id]/bgm
 * Update project BGM configuration
 */
export async function PUT(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: projectId } = await params;
        const updates = await request.json() as Partial<ProjectBGMConfig>;

        const project = await prisma.project.findUnique({
            where: { id: projectId },
            select: { bgmConfig: true },
        });

        if (!project) {
            return NextResponse.json({ error: "Project not found" }, { status: 404 });
        }

        // Merge with existing config
        const existingConfig = parseBGMConfig(project.bgmConfig) || getDefaultBGMConfig();
        const newConfig: ProjectBGMConfig = {
            ...existingConfig,
            ...updates,
        };

        await prisma.project.update({
            where: { id: projectId },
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
 * POST /api/projects/[id]/bgm
 * Generate new BGM using Suno API
 */
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: projectId } = await params;
        const { mood } = await request.json() as { mood?: string };

        const project = await prisma.project.findUnique({
            where: { id: projectId },
            select: {
                id: true,
                bgmConfig: true,
                imageStyle: true,
                comicMode: true,
            },
        });

        if (!project) {
            return NextResponse.json({ error: "Project not found" }, { status: 404 });
        }

        // Get API key
        const sunoApiKey = process.env.SUNO_API_KEY;
        if (!sunoApiKey) {
            return NextResponse.json({ error: "Suno API key not configured" }, { status: 500 });
        }

        // Parse existing config or create default
        const existingConfig = parseBGMConfig(project.bgmConfig) || getDefaultBGMConfig();
        const bgmMood = mood || existingConfig.mood || 'calm';

        // Build prompt
        const projectStyle = extractProjectAudioStyle({
            imageStyle: project.imageStyle,
            comicMode: project.comicMode,
        });

        const bgmPlan = {
            mood: bgmMood,
            bpmRange: getBPMRangeForMood(bgmMood),
        };

        const prompt = buildBGMPrompt(bgmPlan, projectStyle, null);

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
                projectId,
                type: AsyncTaskType.BGM_GENERATION,
                externalId: taskId,
                model: 'suno',
                status: 'PENDING',
                metadata: JSON.stringify({
                    prompt,
                    mood: bgmMood,
                    projectLevel: true,
                }),
            },
        });

        emitTaskUpdate({
            taskId: asyncTask.id,
            projectId,
            panelId: null,
            status: asyncTask.status,
            progress: asyncTask.progress ?? undefined,
        });

        // Update project BGM config
        const newConfig: ProjectBGMConfig = {
            ...existingConfig,
            source: 'generated',
            mood: bgmMood,
            style: projectStyle,
            generationTaskId: taskId,
            trackId: taskId,
        };

        await prisma.project.update({
            where: { id: projectId },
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
