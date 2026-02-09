import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, notFoundResponse, successResponse, noContentResponse, errorResponse } from "@/lib/api/utils";
import { updateSeriesSchema } from "@/lib/schemas/seriesSchemas";
import { requireSeriesOwnership } from "@/lib/auth/utils";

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
        // Check ownership
        const authResult = await requireSeriesOwnership(id);
        if (authResult instanceof NextResponse) return authResult;

        const series = await prisma.series.findUnique({
            where: { id },
            include: {
                characters: {
                    include: {
                        forms: {
                            orderBy: { order: 'asc' }
                        }
                    }
                },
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
        // Check ownership
        const authResult = await requireSeriesOwnership(id);
        if (authResult instanceof NextResponse) return authResult;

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
                cinematicStyle: data.cinematicStyle,
                soraGenerationStyle: data.soraGenerationStyle ?? undefined,
                terminology: toJsonString(data.terminology),
                toneGuideline: data.toneGuideline ?? undefined,
                productionLocks: toJsonString(data.productionLocks),
                qaChecks: toJsonString(data.qaChecks),
                imageResolution: data.imageResolution ?? undefined,
                imageGenModel: data.imageGenModel ?? undefined,
                referenceImageGenModel: data.referenceImageGenModel ?? undefined,
                imageEditModel: data.imageEditModel ?? undefined,
                highFidelityMode: data.highFidelityMode ?? existing.highFidelityMode,
                videoModel: data.videoModel ?? undefined,
                representationType: data.representationType ?? undefined,
                sandiaoMode: data.sandiaoMode ?? existing.sandiaoMode,
                sanitizationConfig: toJsonString(data.sanitizationConfig),
                productionStrategy: data.productionStrategy ?? undefined, // Added productionStrategy
                targetDuration: data.targetDuration ?? undefined,
                aspectRatio: data.aspectRatio ?? undefined,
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

// DELETE /api/series/[id] - Delete a series (guarded or forced)
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;
    const searchParams = request.nextUrl.searchParams;
    const force = searchParams.get("force") === "true";

    try {
        // Check ownership
        const authResult = await requireSeriesOwnership(id);
        if (authResult instanceof NextResponse) return authResult;

        const existing = await prisma.series.findUnique({ where: { id } });
        if (!existing) {
            return notFoundResponse("Series");
        }

        if (force) {
            // Transactional delete of everything related to the series
            await prisma.$transaction(async (tx) => {
                // Delete Episodes (and potentially their nested relations if not set to cascade in schema)
                // Assuming schema handles simple cascades or we delete purely by ID for now.
                // Note: If you have deep relations (panels, etc.), you might rely on DB constraints 
                // or need to delete them explicitly if Prisma doesn't cascade. 
                // For now, let's assume standard cascade or shallow delete needs.

                await tx.episode.deleteMany({ where: { seriesId: id } });
                await tx.seriesCharacter.deleteMany({ where: { seriesId: id } });
                await tx.seriesLocation.deleteMany({ where: { seriesId: id } });

                await tx.series.delete({ where: { id } });
            });

            return noContentResponse();
        }

        // Non-force check
        const [episodeCount, characterCount, locationCount] = await Promise.all([
            prisma.episode.count({ where: { seriesId: id } }),
            prisma.seriesCharacter.count({ where: { seriesId: id } }),
            prisma.seriesLocation.count({ where: { seriesId: id } }),
        ]);

        if (episodeCount > 0) {
            return errorResponse("Series has episodes attached; remove them or use force delete", 400);
        }
        if (characterCount > 0 || locationCount > 0) {
            return errorResponse("Series still has characters or locations; delete them first or use force delete", 400);
        }

        await prisma.series.delete({ where: { id } });
        return noContentResponse();
    } catch (error) {
        return handleApiError(error, "delete series");
    }
}
