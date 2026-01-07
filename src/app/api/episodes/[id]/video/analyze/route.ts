import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { getEpisodeId, handleApiError, successResponse, notFoundResponse } from "@/lib/apiUtils";
import { callVideoDirectorAI } from "@/app/api/episodes/[id]/video/analyze/aiAnalysis";
import { parseAIBatchConfigs } from "@/lib/ai/videoConfigBuilder";
import type { VideoDirectorConfig } from "@/lib/ai/configBuilder";
import { serializeSoundDesignSpec, type BGMMood } from "@/lib/audio/soundDesign";
import type { SoundDesignSpec, VoiceConfig, Character } from "@/types/episode";

type SegmentStrategy = "auto" | "single" | { mode: "fixed"; count: number };

function normalizeSegmentStrategy(value: unknown): SegmentStrategy {
    if (value === "auto" || value === "single") return value;
    if (value && typeof value === "object" && (value as { mode?: string }).mode === "fixed") {
        const raw = (value as { count?: number }).count;
        const count = Number.isFinite(raw) ? Math.max(1, Math.floor(raw as number)) : 0;
        if (count > 0) {
            return { mode: "fixed", count };
        }
    }
    return "auto";
}

// POST /api/episodes/[id]/video/analyze
// Initiate AI Analysis as an asynchronous task
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const episodeId = await getEpisodeId(params);

        // Parse request body for scope and filter options
        let requestBody: {
            scope?: "audio" | "video" | "all";
            panelIds?: string[];
            sceneIds?: string[];
            target?: "video_director" | "audio_director";
            segmentStrategy?: SegmentStrategy;
            perceptionImage?: { enabled?: boolean };
        } = {};

        try {
            requestBody = await request.json().catch(() => ({}));
        } catch {
            // Request body is optional
        }

        const target = requestBody.target || "video_director";
        const scope = target === "audio_director"
            ? "audio"
            : (requestBody.scope || "all");
        const filterPanelIds = requestBody.panelIds;
        const filterSceneIds = requestBody.sceneIds;
        const segmentStrategy = target === "audio_director"
            ? normalizeSegmentStrategy(requestBody.segmentStrategy)
            : undefined;
        const perceptionImage = typeof requestBody.perceptionImage?.enabled === "boolean"
            ? { enabled: requestBody.perceptionImage.enabled }
            : undefined;

        // Fetch episode to validate and count panels
        const episode = await prisma.episode.findUnique({
            where: { id: episodeId },
            include: {
                panels: {
                    orderBy: { order: "asc" },
                },
                // We don't need full characters/story here, just enough to count
            }
        });

        if (!episode) {
            return notFoundResponse("Episode");
        }

        // Determine which panels to analyze
        let panelsToAnalyze = episode.panels;
        if (filterPanelIds && filterPanelIds.length > 0) {
            panelsToAnalyze = panelsToAnalyze.filter(p => filterPanelIds.includes(p.id));
        }
        if (filterSceneIds && filterSceneIds.length > 0) {
            panelsToAnalyze = panelsToAnalyze.filter(p => p.sceneId && filterSceneIds.includes(p.sceneId));
        }

        if (panelsToAnalyze.length === 0) {
            return successResponse({ configs: [], message: "No panels to analyze" });
        }

        // Create the Async Task
        // Store the *intent* in metadata. The background worker will fetch data and process.
        // For faithful reproduction of filtering, we should store the target panel IDs if filtered.
        const metadata = {
            target,
            panelCount: panelsToAnalyze.length,
            scope,
            lastProcessedIndex: 0,
            configs: [],
            panelIds: (filterPanelIds || filterSceneIds) ? panelsToAnalyze.map(p => p.id) : undefined,
            segmentStrategy,
            perceptionImage,
        };

        const task = await prisma.asyncTask.create({
            data: {
                episodeId,
                type: 'AI_ANALYSIS',
                status: 'PENDING', // Start as PENDING to be picked up by polling
                metadata: JSON.stringify(metadata)
            }
        });

        // Return immediately with task ID
        return successResponse({
            taskId: task.id,
            status: 'PENDING',
            message: "AI Analysis queued",
            queued: panelsToAnalyze.length
        });

    } catch (error) {
        return handleApiError(error, "initiate video analysis");
    }
}

// PATCH /api/episodes/[id]/video/analyze
// Apply analyzed configs to panels
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        await getEpisodeId(params);
        const body = await request.json();
        const { configs } = body as { configs: VideoDirectorConfig[] };

        if (!configs || !Array.isArray(configs)) {
            return successResponse({ error: "Invalid configs" }, 400);
        }

        // Update each panel with video config and sound design
        const updatePromises = configs.map(async (config) => {
            const updateData: {
                videoDuration?: number;
                cameraMotion?: string;
                cameraAngle?: string | null;
                transitionType?: string;
                rhythmTag?: string | null;
                timelineStart?: number | null;
                subtitleInTime?: number | null;
                subtitleOutTime?: number | null;
                soundDesignSpec?: string;
                useEndFrame?: boolean;
            } = {};

            // Update video parameters
            if (config.duration !== undefined) {
                updateData.videoDuration = config.duration;
            }
            if (config.cameraMotion !== undefined) {
                updateData.cameraMotion = config.cameraMotion;
            }
            if (config.cameraAngle !== undefined) {
                updateData.cameraAngle = config.cameraAngle;
            }
            if (config.transitionType !== undefined) {
                updateData.transitionType = config.transitionType;
            }
            if (config.rhythmTag !== undefined) {
                updateData.rhythmTag = config.rhythmTag;
            }
            if (config.timelineConfig) {
                if (config.timelineConfig.timelineStart !== undefined) {
                    updateData.timelineStart = config.timelineConfig.timelineStart;
                }
                if (config.timelineConfig.subtitleInTime !== undefined) {
                    updateData.subtitleInTime = config.timelineConfig.subtitleInTime;
                }
                if (config.timelineConfig.subtitleOutTime !== undefined) {
                    updateData.subtitleOutTime = config.timelineConfig.subtitleOutTime;
                }
            }

            // Update sound design spec if provided
            if (config.soundDesign) {
                // We need to fetch the existing sound design to merge cleanly, 
                // but for bulk updates typically we overwrite or merge carefully.
                // Here we assume the config.soundDesign is the *new desired state* derived from AI.

                // However, preserving existing fields not touched by AI is tricky without fetching.
                // The AI analysis helper `buildVideoDirectorConfig` should have handled merging logic 
                // if it had access to original panel data.

                // For simplicity and performance in PATCH, we'll construct the spec from config.

                const mergedSoundDesign: SoundDesignSpec = { ...config.soundDesign };

                // Add voiceLine if voiceConfig is provided (backward compatibility / overlap)
                if (config.voiceConfig && !mergedSoundDesign.voiceLine) {
                    mergedSoundDesign.voiceLine = {
                        voiceConfig: config.voiceConfig,
                    };
                }

                // Add narration if provided
                if (config.narration) {
                    mergedSoundDesign.narration = config.narration;
                }

                // Add bgmNarrationAdjustment to BGM if provided
                if (config.bgmNarrationAdjustment && mergedSoundDesign.bgm) {
                    mergedSoundDesign.bgm.narrationAdjustment = config.bgmNarrationAdjustment;
                } else if (config.bgmNarrationAdjustment && !mergedSoundDesign.bgm) {
                    // Create BGM with narrationAdjustment if BGM doesn't exist
                    mergedSoundDesign.bgm = {
                        mood: config.bgmMood as BGMMood || "calm",
                        narrationAdjustment: config.bgmNarrationAdjustment,
                    };
                }

                const serialized = serializeSoundDesignSpec(mergedSoundDesign);
                if (serialized) {
                    updateData.soundDesignSpec = serialized;
                }
            } else {
                // If only voiceConfig or narration is provided without soundDesign
                if (config.voiceConfig || config.narration) {
                    const soundDesign: SoundDesignSpec = {};
                    if (config.voiceConfig) soundDesign.voiceLine = { voiceConfig: config.voiceConfig };
                    if (config.narration) soundDesign.narration = config.narration;
                    const serialized = serializeSoundDesignSpec(soundDesign);
                    if (serialized) {
                        updateData.soundDesignSpec = serialized;
                    }
                }
            }

            // Update useEndFrame if provided
            if (config.useEndFrame !== undefined) {
                updateData.useEndFrame = config.useEndFrame;
            }

            if (Object.keys(updateData).length > 0) {
                await prisma.panel.update({
                    where: { id: config.panelId },
                    data: updateData
                });
            }
        });

        await Promise.all(updatePromises);

        return successResponse({ message: "Updated panels" });

    } catch (error) {
        return handleApiError(error, "apply video configs");
    }
}
