import type { NextRequest } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, notFoundResponse, getRouteParams } from "@/lib/api/utils";
import { parseStyleLocks } from "@/lib/style/styleLocks";
import type { StyleLocks } from "@/types/style";
import { BaselineService } from "@/lib/episode/services/baselineService";

// GET /api/series/[id]/style-locks - Get series style locks configuration
export async function GET(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: seriesId } = await getRouteParams(params);
        
        const series = await prisma.series.findUnique({
            where: { id: seriesId },
        });

        if (!series) {
            return notFoundResponse("Series not found");
        }

        const styleLocks = parseStyleLocks(series.styleLocks);

        return successResponse({
            styleLocks: styleLocks || {
                lockedFields: [],
                allowEpisodeOverride: true,
                forceSyncToEpisodes: false,
            },
        });
    } catch (error) {
        return handleApiError(error, "get style locks");
    }
}

// PATCH /api/series/[id]/style-locks - Update series style locks configuration
export async function PATCH(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: seriesId } = await getRouteParams(params);
        const body = await request.json();

        // Validate style locks structure
        const styleLocks: StyleLocks = {
            lockedFields: Array.isArray(body.lockedFields) ? body.lockedFields : [],
            allowEpisodeOverride: body.allowEpisodeOverride !== undefined ? body.allowEpisodeOverride : true,
            forceSyncToEpisodes: body.forceSyncToEpisodes !== undefined ? body.forceSyncToEpisodes : false,
        };

        // Validate locked fields
        const validFields = [
            'stylePreset',
            'styleDetail',
            'globalNegativePrompt',
            'colorPalette',
            'lightingStyle',
            'textureStyle',
            'cinematicStyle',
            'toneGuideline',
        ];
        const invalidFields = (styleLocks.lockedFields || []).filter(f => !validFields.includes(f));
        if (invalidFields.length > 0) {
            return successResponse(
                { error: `Invalid locked fields: ${invalidFields.join(', ')}` },
                400
            );
        }

        const updated = await prisma.series.update({
            where: { id: seriesId },
            data: {
                styleLocks: JSON.stringify(styleLocks),
            },
        });

        return successResponse({
            styleLocks: parseStyleLocks(updated.styleLocks),
        });
    } catch (error) {
        return handleApiError(error, "update style locks");
    }
}

// POST /api/series/[id]/style-locks/sync-all - Sync style to all episodes in series
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: seriesId } = await getRouteParams(params);
        const body = await request.json();
        const forceSync = body.forceSync === true; // Optional: force sync all fields

        const series = await prisma.series.findUnique({
            where: { id: seriesId },
        });

        if (!series) {
            return notFoundResponse("Series not found");
        }

        // Get all episodes in this series
        const episodes = await prisma.episode.findMany({
            where: { seriesId },
            select: { id: true },
        });

        const results = await Promise.all(
            episodes.map(async (episode) => {
                try {
                    const syncedFields = await BaselineService.syncSeriesStyle(
                        episode.id,
                        forceSync
                    );
                    return {
                        episodeId: episode.id,
                        syncedFields,
                        success: true,
                    };
                } catch (error) {
                    return {
                        episodeId: episode.id,
                        syncedFields: [],
                        success: false,
                        error: error instanceof Error ? error.message : String(error),
                    };
                }
            })
        );

        const successCount = results.filter(r => r.success).length;
        const totalSyncedFields = results.reduce((sum, r) => sum + r.syncedFields.length, 0);

        return successResponse({
            synced: successCount,
            total: episodes.length,
            totalSyncedFields,
            results,
        });
    } catch (error) {
        return handleApiError(error, "sync style to all episodes");
    }
}
