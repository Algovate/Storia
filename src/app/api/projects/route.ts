import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { handleApiError, successResponse, errorResponse } from "@/lib/apiUtils";
import { createProjectSchema, PROJECT_DEFAULTS } from "@/lib/schemas/projectSchemas";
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

// GET /api/projects - List all projects
export async function GET() {
    try {
        const projects = await prisma.project.findMany({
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

        return successResponse(projects);
    } catch (error) {
        return handleApiError(error, "fetch projects");
    }
}

// POST /api/projects - Create a new project
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const data = createProjectSchema.parse(body);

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
            };
        }

        const episodeNumber = data.episodeNumber ?? 1;
        if (data.seriesId) {
            const existingEpisode = await prisma.project.findFirst({
                where: {
                    seriesId: data.seriesId,
                    episodeNumber,
                },
            });
            if (existingEpisode) {
                return errorResponse("该剧集编号已存在", 409);
            }
        }

        const project = await prisma.project.create({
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
                ttsModel: data.ttsModel ?? seriesDefaults.ttsModel ?? PROJECT_DEFAULTS.ttsModel,
                imageResolution: seriesDefaults.imageResolution ?? undefined,
                imageGenModel: data.imageGenModel ?? seriesDefaults.imageGenModel ?? PROJECT_DEFAULTS.imageGenModel,
                highFidelityMode: seriesDefaults.highFidelityMode ?? false,
                targetDuration: data.targetDuration,
                videoModel: seriesDefaults.videoModel ?? PROJECT_DEFAULTS.videoModel,
                videoGenerationConfig: JSON.stringify(PROJECT_DEFAULTS.videoGenerationConfig),
            } as any,
        });

        if (data.seriesId) {
            await SeriesService.cloneSeriesAssetsToProject(data.seriesId, project.id);
        }

        return successResponse(project, 201);
    } catch (error) {
        return handleApiError(error, "create project");
    }
}
