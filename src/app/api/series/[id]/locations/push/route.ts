import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/infra/db";
import { handleApiError, successResponse, notFoundResponse, errorResponse, getRouteParams } from "@/lib/api/utils";
import { z } from "zod";
import { requireSeriesOwnership } from "@/lib/auth/utils";

const pushLocationSchema = z.object({
    episodeLocationId: z.string(),
});

// POST /api/series/[id]/locations/push
// Updates a series location with data from an episode location
export async function POST(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: seriesId } = await getRouteParams(params);

        // Check ownership
        const authResult = await requireSeriesOwnership(seriesId);
        if (authResult instanceof NextResponse) return authResult;

        const body = await request.json();
        const { episodeLocationId } = pushLocationSchema.parse(body);

        // 1. Fetch Episode Location
        const episodeLocation = await prisma.episodeLocation.findUnique({
            where: { id: episodeLocationId },
        });

        if (!episodeLocation) {
            return notFoundResponse("Episode location");
        }

        if (!episodeLocation.seriesLocationId) {
            return errorResponse("Location is not linked to a series location", 400);
        }

        // 2. Fetch Series Location to ensure it exists and belongs to this series
        const seriesLocation = await prisma.seriesLocation.findUnique({
            where: { id: episodeLocation.seriesLocationId },
        });

        if (!seriesLocation) {
            return notFoundResponse("Series location");
        }

        if (seriesLocation.seriesId !== seriesId) {
            return errorResponse("Series location does not belong to this series", 400);
        }

        // 3. Prepare Update Data
        // Overwrite series location fields with episode location fields
        const updateData: any = {
            name: episodeLocation.name,
            description: episodeLocation.description,
        };

        // 4. Handle Image
        // If episode location has an image, update the series location image
        if (episodeLocation.imageUrl) {
            updateData.imageUrl = episodeLocation.imageUrl;
            updateData.thumbnailUrl = episodeLocation.thumbnailUrl;
            updateData.imageData = episodeLocation.imageData;
            updateData.isConfirmed = episodeLocation.isConfirmed;
        }

        // 5. Perform Update
        const updatedSeriesLocation = await prisma.seriesLocation.update({
            where: { id: seriesLocation.id },
            data: updateData,
        });

        return successResponse({ seriesLocation: updatedSeriesLocation });

    } catch (error) {
        return handleApiError(error, "push episode location to series");
    }
}
