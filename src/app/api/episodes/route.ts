import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { handleApiError, successResponse, errorResponse } from "@/lib/apiUtils";
import { createEpisodeSchema, EPISODE_DEFAULTS } from "@/lib/schemas/episodeSchemas";
import { SeriesService } from "@/lib/services/seriesService";

function toJsonString(value: unknown) {
    if (value === undefined) return undefined;
    if (value === null) return null;
    if (typeof value === "string") return value;
    try {
        return JSON.stringify(value);
    } catch {
        return null;
    }
}

// GET /api/episodes - List all episodes
export async function GET() {
    try {
        const episodes = await prisma.episode.findMany({
            orderBy: { updatedAt: "desc" },
            include: {
                series: {
                    select: {
                        id: true,
                        name: true,
                    },
                },
                _count: {
                    select: { panels: true, characters: true },
                },
            },
        });

        return successResponse(episodes);
    } catch (error) {
        return handleApiError(error, "fetch episodes");
    }
}

// POST /api/episodes - Create a new episode
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const data = createEpisodeSchema.parse(body);

        let seriesDefaults: any = {};
        if (data.seriesId) {
            const series = await prisma.series.findUnique({
                where: { id: data.seriesId },
                select: {
                    id: true,
                    stylePreset: true,
                    styleDetail: true,
                    globalNegativePrompt: true,
                    consistencyProfile: true,
                    bgmConfig: true,
                    narratorVoiceConfig: true,
                    ttsModel: true,
                    imageResolution: true,
                    imageGenModel: true,
                    highFidelityMode: true,
                    videoModel: true,
                    sandiaoMode: true,
                    targetDuration: true,
                    aspectRatio: true,
                },
            });
            if (!series) {
                return errorResponse("Series not found", 400);
            }

            seriesDefaults = {
                stylePreset: series.stylePreset ?? undefined,
                styleDetail: series.styleDetail ?? undefined,
                globalNegativePrompt: series.globalNegativePrompt ?? undefined,
                consistencyProfile: series.consistencyProfile ?? undefined,
                bgmConfig: series.bgmConfig ?? undefined,
                narratorVoiceConfig: toJsonString(series.narratorVoiceConfig) ?? undefined,
                ttsModel: series.ttsModel ?? undefined,
                imageResolution: series.imageResolution ?? undefined,
                imageGenModel: series.imageGenModel ?? undefined,
                highFidelityMode: series.highFidelityMode ?? undefined,
                videoModel: series.videoModel ?? undefined,
                sandiaoMode: series.sandiaoMode ?? undefined,
                targetDuration: series.targetDuration ?? undefined,
                aspectRatio: series.aspectRatio ?? undefined,
            };
        }

        const episodeNumber = data.episodeNumber ?? 1;
        if (data.seriesId) {
            const existingEpisode = await prisma.episode.findFirst({
                where: {
                    seriesId: data.seriesId,
                    episodeNumber,
                },
            });
            if (existingEpisode) {
                return errorResponse("该剧集编号已存在", 409);
            }
        }

        const episode = await prisma.episode.create({
            data: {
                name: data.name,
                description: data.description,
                seriesId: data.seriesId ?? undefined,
                episodeNumber,
                representationType: data.representationType,
                stylePreset: data.stylePreset ?? seriesDefaults.stylePreset,
                styleDetail: data.styleDetail ?? seriesDefaults.styleDetail,
                globalNegativePrompt: seriesDefaults.globalNegativePrompt ?? undefined,
                consistencyProfile: seriesDefaults.consistencyProfile ?? undefined,
                bgmConfig: seriesDefaults.bgmConfig ?? undefined,
                narratorVoiceConfig: seriesDefaults.narratorVoiceConfig ?? undefined,
                ttsModel: data.ttsModel ?? seriesDefaults.ttsModel ?? EPISODE_DEFAULTS.ttsModel,
                imageResolution: seriesDefaults.imageResolution ?? undefined,
                imageGenModel: data.imageGenModel ?? seriesDefaults.imageGenModel ?? EPISODE_DEFAULTS.imageGenModel,
                highFidelityMode: seriesDefaults.highFidelityMode ?? false,
                targetDuration: data.targetDuration ?? seriesDefaults.targetDuration ?? 180,
                aspectRatio: seriesDefaults.aspectRatio ?? EPISODE_DEFAULTS.aspectRatio ?? "16:9",
                // autoExpandAction is deprecated - removed
                videoModel: seriesDefaults.videoModel ?? EPISODE_DEFAULTS.videoModel,
                sandiaoMode: data.sandiaoMode ?? seriesDefaults.sandiaoMode ?? false,
                videoGenerationConfig: JSON.stringify(EPISODE_DEFAULTS.videoGenerationConfig),
            } as any,
        });

        if (data.seriesId) {
            // "On-Demand" sync model is now used during parsing, so no eager sync here.
        }

        return successResponse(episode, 201);
    } catch (error) {
        return handleApiError(error, "create episode");
    }
}
