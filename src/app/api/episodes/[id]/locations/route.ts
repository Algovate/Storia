import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/infra/db";
import { LocationService } from "@/lib/resources/locationService";
import { handleApiError, successResponse } from "@/lib/api/utils";
import { requireEpisodeOwnership } from "@/lib/auth/utils";

export async function GET(
    _req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: episodeId } = await params;
        
        // Check ownership
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof NextResponse) return authResult;

        const locations = await LocationService.getEpisodeLocations(episodeId);
        return successResponse(locations);
    } catch (error) {
        return handleApiError(error, "fetch episode locations");
    }
}

export async function POST(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: episodeId } = await params;
        
        // Check ownership
        const authResult = await requireEpisodeOwnership(episodeId);
        if (authResult instanceof NextResponse) return authResult;

        const body = await req.json();
        const { name, description, imageUrl, seriesLocationId } = body;

        if (!name) {
            return successResponse({ error: "Location name is required" }, 400);
        }

        // Use findOrCreate to avoid duplicates
        const location = await LocationService.findOrCreateLocation(episodeId, name, seriesLocationId, imageUrl);

        // Check if we need to update description or imageUrl (if it was just created or empty)
        const updates: { description?: string; imageUrl?: string } = {};
        if (description && (!location.description || location.description.startsWith("Location derived"))) {
            updates.description = description;
        }
        if (imageUrl && !location.imageUrl) {
            updates.imageUrl = imageUrl;
        }

        if (Object.keys(updates).length > 0) {
            const updated = await prisma.episodeLocation.update({
                where: { id: location.id },
                data: updates
            });
            return successResponse(updated);
        }

        return successResponse(location);
    } catch (error) {
        return handleApiError(error, "create episode location");
    }
}
