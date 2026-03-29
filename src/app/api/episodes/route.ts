import { NextRequest } from "next/server";
import { getEffectiveModel } from "@/lib/config/loader";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, errorResponse } from "@/lib/api/utils";
import { createEpisodeSchema, EPISODE_DEFAULTS } from "@/lib/schemas/episodeSchemas";
import { getCurrentUser } from "@/lib/auth/utils";
import { DEFAULT_PANELING_STRATEGY, type PanelingStrategy } from "@/lib/story/panelingStrategy";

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

// GET /api/episodes - List all episodes (filtered by user)
export async function GET() {
    try {
        const user = await getCurrentUser();

        // 构建查询条件：已登录用户只看自己的，未登录或管理员看全部
        const whereClause = user && user.role !== "admin"
            ? { OR: [{ userId: user.id }, { userId: null }] }
            : {};

        const episodes = await prisma.episode.findMany({
            where: whereClause,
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
        const user = await getCurrentUser();

        const body = await request.json();
        const data = createEpisodeSchema.parse(body);
        const hasExplicitPanelingStrategy = Object.prototype.hasOwnProperty.call(body, "panelingStrategy");

        let seriesDefaults: Record<string, unknown> = {};
        if (data.seriesId) {
            const series = await prisma.series.findUnique({
                where: { id: data.seriesId },
                select: {
                    id: true,
                    userId: true,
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
                    panelingStrategy: true,
                    targetDuration: true,
                    aspectRatio: true,
                },
            });
            if (!series) {
                return errorResponse("Series not found", 400);
            }

            // 检查用户是否有权限使用此系列
            if (user && user.role !== "admin" && series.userId && series.userId !== user.id) {
                return errorResponse("无权使用此系列", 403);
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
                panelingStrategy: series.panelingStrategy ?? undefined,
                targetDuration: series.targetDuration ?? undefined,
                aspectRatio: series.aspectRatio ?? undefined,
            };
        }

        // Verify valid user in DB to prevent foreign key constraint violation (stale session)
        let validUserId: string | undefined = undefined;
        if (user?.id) {
            const dbUser = await prisma.user.findUnique({
                where: { id: user.id },
                select: { id: true }
            });
            if (dbUser) {
                validUserId = dbUser.id;
            } else {
                console.warn(`[CreateEpisode] Stale session detected for user ID: ${user.id}. Proceeding as anonymous/unlinked.`);
            }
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
                userId: validUserId, // Use verified user ID
                seriesId: data.seriesId ?? undefined,
                episodeNumber,
                representationType: data.representationType,
                panelingStrategy: hasExplicitPanelingStrategy
                    ? data.panelingStrategy
                    : (seriesDefaults.panelingStrategy as PanelingStrategy | undefined ?? DEFAULT_PANELING_STRATEGY),
                stylePreset: data.stylePreset ?? seriesDefaults.stylePreset as string | undefined,
                styleDetail: data.styleDetail ?? seriesDefaults.styleDetail as string | undefined,
                globalNegativePrompt: seriesDefaults.globalNegativePrompt as string | undefined ?? undefined,
                consistencyProfile: seriesDefaults.consistencyProfile as string | undefined ?? undefined,
                bgmConfig: seriesDefaults.bgmConfig as string | undefined ?? undefined,
                narratorVoiceConfig: seriesDefaults.narratorVoiceConfig as string | undefined ?? undefined,
                ttsModel: data.ttsModel ?? seriesDefaults.ttsModel as string | undefined ?? getEffectiveModel("tts"),
                imageResolution: seriesDefaults.imageResolution as string | undefined ?? undefined,
                imageGenModel: data.imageGenModel ?? seriesDefaults.imageGenModel as string | undefined ?? getEffectiveModel("image_generation"),
                highFidelityMode: seriesDefaults.highFidelityMode as boolean | undefined ?? false,
                targetDuration: data.targetDuration ?? seriesDefaults.targetDuration as number | undefined ?? EPISODE_DEFAULTS.targetDuration,
                editingBuffer: data.editingBuffer ?? 1.0,
                aspectRatio: seriesDefaults.aspectRatio as string | undefined ?? EPISODE_DEFAULTS.aspectRatio ?? "16:9",
                videoModel: seriesDefaults.videoModel as string | undefined ?? getEffectiveModel("video_generation"),
                videoMode: data.videoMode ?? "narrative",
                videoGenerationConfig: JSON.stringify(EPISODE_DEFAULTS.videoGenerationConfig),
            },
        });

        return successResponse(episode, 201);
    } catch (error) {
        return handleApiError(error, "create episode");
    }
}
