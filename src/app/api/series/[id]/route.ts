import { NextRequest, NextResponse } from "next/server";
import { handleApiError, notFoundResponse, successResponse, noContentResponse, badRequestResponse } from "@/lib/api/utils";
import { updateSeriesSchema } from "@/lib/series/validation";
import { requireSeriesOwnership } from "@/lib/auth/utils";
import { SeriesService } from "@/lib/series/service";
import prisma from "@/lib/infra/db";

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

        const series = await SeriesService.findById(id);
        if (!series) {
            return notFoundResponse("Series");
        }

        return successResponse(series);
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

        const series = await SeriesService.updateSeries(id, data);
        return successResponse(series);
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

        if (force) {
            await SeriesService.deleteSeries(id);
            return noContentResponse();
        }

        // Non-force check: block if there's any related data
        const { episodeCount, characterCount } = await SeriesService.getSeriesCounts(id);

        if (episodeCount > 0 || characterCount > 0) {
            return badRequestResponse("Series has episodes or characters attached; use force=true to delete all.");
        }

        await prisma.series.delete({ where: { id } });
        return noContentResponse();
    } catch (error) {
        return handleApiError(error, "delete series");
    }
}
