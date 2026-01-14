import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { handleApiError, notFoundResponse, successResponse, noContentResponse, errorResponse } from "@/lib/apiUtils";
import { updateSeriesSchema } from "@/lib/schemas/seriesSchemas";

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

// GET /api/series/[id] - Fetch a single series with assets
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;
    try {
        const series = await prisma.series.findUnique({
            where: { id },
            include: {
                characters: true,
                locations: true,
                episodes: {
                    select: {
                        id: true,
                        name: true,
                        episodeNumber: true,
                        updatedAt: true,
                    },
                },
            },
        });

        if (!series) {
            return notFoundResponse("Series");
        }

        // Parse sanitizationConfig for response
        let sanitizationConfig = null;
        if (series.sanitizationConfig) {
            try {
                sanitizationConfig = typeof series.sanitizationConfig === "string"
                    ? JSON.parse(series.sanitizationConfig)
                    : series.sanitizationConfig;
            } catch {
                console.warn("Failed to parse series sanitizationConfig");
            }
        }

        return successResponse({
            ...series,
            sanitizationConfig,
        });
    } catch (error) {
        return handleApiError(error, "fetch series");
    }
}

// PATCH /api/series/[id] - Update series metadata
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
    const { id } = await params;
    try {
        const body = await request.json();
        const data = updateSeriesSchema.parse(body);

        const existing = await prisma.series.findUnique({ where: { id } });
        if (!existing) {
            return notFoundResponse("Series");
        }

        const updated = await prisma.series.update({
            where: { id },
            data: {
                name: data.name ?? undefined,
                description: data.description,
                stylePreset: data.stylePreset,
                styleDetail: data.styleDetail,
                globalNegativePrompt: data.globalNegativePrompt,
                consistencyProfile: toJsonString(data.consistencyProfile),
                bgmConfig: toJsonString(data.bgmConfig),
                narratorVoiceConfig: toJsonString(data.narratorVoiceConfig),
                ttsModel: data.ttsModel ?? undefined,
                colorPalette: toJsonString(data.colorPalette),
                lightingStyle: data.lightingStyle ?? undefined,
                textureStyle: data.textureStyle ?? undefined,
                dialogueRules: toJsonString(data.dialogueRules),
                propsConfig: toJsonString(data.propsConfig),
                cinematicStyle: data.cinematicStyle as string | undefined,
                terminology: toJsonString(data.terminology),
                toneGuideline: data.toneGuideline ?? undefined,
                productionLocks: toJsonString(data.productionLocks),
                qaChecks: toJsonString(data.qaChecks),
                imageResolution: data.imageResolution ?? undefined,
                imageGenModel: data.imageGenModel ?? undefined,
                highFidelityMode: data.highFidelityMode ?? existing.highFidelityMode,
                videoModel: data.videoModel ?? undefined,
                representationType: data.representationType ?? undefined,
                sandiaoMode: data.sandiaoMode ?? existing.sandiaoMode,
                sanitizationConfig: toJsonString(data.sanitizationConfig),
                productionStrategy: data.productionStrategy ?? undefined, // Added productionStrategy
            },
        });

        // Parse sanitizationConfig for response (consistent with GET endpoint)
        let sanitizationConfig = null;
        if (updated.sanitizationConfig) {
            try {
                sanitizationConfig = typeof updated.sanitizationConfig === "string"
                    ? JSON.parse(updated.sanitizationConfig)
                    : updated.sanitizationConfig;
            } catch {
                console.warn("Failed to parse series sanitizationConfig");
            }
        }

        return successResponse({
            ...updated,
            sanitizationConfig,
        });
    } catch (error) {
        return handleApiError(error, "update series");
    }
}

// DELETE /api/series/[id] - Delete a series (guarded)
export async function DELETE(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;
    try {
        const existing = await prisma.series.findUnique({ where: { id } });
        if (!existing) {
            return notFoundResponse("Series");
        }

        const [episodeCount, characterCount, locationCount] = await Promise.all([
            prisma.episode.count({ where: { seriesId: id } }),
            prisma.seriesCharacter.count({ where: { seriesId: id } }),
            prisma.seriesLocation.count({ where: { seriesId: id } }),
        ]);

        if (episodeCount > 0) {
            return errorResponse("Series has episodes attached; remove or detach them before deletion", 400);
        }
        if (characterCount > 0 || locationCount > 0) {
            return errorResponse("Series still has characters or locations; delete them first", 400);
        }

        await prisma.series.delete({ where: { id } });
        return noContentResponse();
    } catch (error) {
        return handleApiError(error, "delete series");
    }
}
