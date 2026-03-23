import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { deleteEpisodeAndCleanup } from "@/lib/episodes/deleteEpisode";
import {
    getEpisodeId,
    handleApiError,
    successResponse,
    notFoundResponse,
    noContentResponse,
    errorResponse,
} from "@/lib/api/utils";
import { requireEpisodeOwnership } from "@/lib/auth/utils";
import {
    updateEpisodeSchema,
    validateProductionLocks,
    validateAndMigrateImageModel,
} from "@/lib/episodes/validation";
import {
    findEpisodeById,
} from "@/lib/episodes/service";
import { generationsQuery } from "@/lib/infra/queryBuilders";

/**
 * Serialize config fields to JSON strings for database storage
 */
function serializeConfigFields(
    validatedData: any
): Record<string, unknown> {
    const dataToUpdate: Record<string, unknown> = { ...validatedData };

    if (validatedData.narratorVoiceConfig !== undefined) {
        dataToUpdate.narratorVoiceConfig = validatedData.narratorVoiceConfig
            ? JSON.stringify(validatedData.narratorVoiceConfig)
            : null;
    }

    if (validatedData.videoGenerationConfig !== undefined) {
        dataToUpdate.videoGenerationConfig = validatedData.videoGenerationConfig
            ? JSON.stringify(validatedData.videoGenerationConfig)
            : null;
    }

    if (validatedData.sanitizationConfig !== undefined) {
        dataToUpdate.sanitizationConfig = validatedData.sanitizationConfig
            ? JSON.stringify(validatedData.sanitizationConfig)
            : null;
    }

    return dataToUpdate;
}

// GET /api/episodes/[id] - Get episode details
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const id = await getEpisodeId(params);

        // Check ownership
        const authResult = await requireEpisodeOwnership(id);
        if (authResult instanceof NextResponse) return authResult;

        const episode = await findEpisodeById(id);
        if (!episode) {
            return notFoundResponse("Episode");
        }

        return successResponse(episode);
    } catch (error) {
        return handleApiError(error, "fetch episode");
    }
}

// PATCH /api/episodes/[id] - Update episode
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const id = await getEpisodeId(params);

        // Check ownership
        const authResult = await requireEpisodeOwnership(id);
        if (authResult instanceof NextResponse) return authResult;

        let body: unknown;
        try {
            body = await request.json();
        } catch (parseError) {
            console.error("Failed to parse request body:", parseError);
            return NextResponse.json(
                { error: "Invalid JSON in request body" },
                { status: 400 }
            );
        }

        // Use safeParse to get better error details
        const validationResult = updateEpisodeSchema.safeParse(body as Record<string, unknown>);
        if (!validationResult.success) {
            const errorDetails = validationResult.error.errors;
            const errorMessage = `Validation failed: ${errorDetails.map(e => `${e.path.join('.')}: ${e.message}`).join(', ')}`;
            console.error("Episode update validation failed:", errorMessage);
            return NextResponse.json(
                {
                    error: errorMessage,
                    details: errorDetails,
                },
                { status: 400 }
            );
        }
        const validatedData = validationResult.data;

        // Get episode with series info to check production locks
        const existingEpisode = await prisma.episode.findUnique({
            where: { id },
            include: {
                series: {
                    select: { productionLocks: true },
                },
            },
        });

        if (!existingEpisode) {
            return notFoundResponse("Episode");
        }

        // Check production locks from series
        const lockedFields = validateProductionLocks(
            existingEpisode.series?.productionLocks,
            validatedData
        );
        if (lockedFields.length > 0) {
            return errorResponse(
                `以下字段被系列锁定，无法修改: ${lockedFields.join(", ")}`,
                403
            );
        }

        // Validate and migrate imageGenModel if provided
        const modelValidationError = validateAndMigrateImageModel(validatedData);
        if (modelValidationError) {
            return modelValidationError;
        }

        const targetSeriesId = validatedData.seriesId ?? existingEpisode.seriesId;
        const targetEpisodeNumber = validatedData.episodeNumber ?? existingEpisode.episodeNumber ?? 1;
        if (targetSeriesId && targetEpisodeNumber) {
            const conflict = await prisma.episode.findFirst({
                where: {
                    seriesId: targetSeriesId,
                    episodeNumber: targetEpisodeNumber,
                    NOT: { id },
                },
            });
            if (conflict) {
                return errorResponse("该剧集编号已存在", 409);
            }
        }

        // Serialize config fields to JSON strings for storage
        const dataToUpdate = serializeConfigFields(validatedData);

        await prisma.episode.update({
            where: { id },
            data: dataToUpdate,
        });

        const episode = await findEpisodeById(id);
        if (!episode) {
            return notFoundResponse("Episode");
        }

        return successResponse(episode);
    } catch (error) {
        return handleApiError(error, "update episode");
    }
}

// DELETE /api/episodes/[id] - Delete episode
export async function DELETE(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const id = await getEpisodeId(params);

        // Check ownership
        const authResult = await requireEpisodeOwnership(id);
        if (authResult instanceof NextResponse) return authResult;

        await deleteEpisodeAndCleanup(id);

        return noContentResponse();
    } catch (error) {
        return handleApiError(error, "delete episode");
    }
}
