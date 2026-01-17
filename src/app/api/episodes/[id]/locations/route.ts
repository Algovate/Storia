import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/infra/db";
import { LocationService } from "@/lib/resources/locationService";
import { successResponse, errorResponse } from "@/lib/api/response";

export async function GET(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: episodeId } = await params;
        const locations = await LocationService.getEpisodeLocations(episodeId);
        return NextResponse.json(locations);
    } catch (error) {
        console.error("[Locations API]", error);
        return errorResponse("Failed to fetch locations", 500);
    }
}

export async function POST(
    req: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id: episodeId } = await params;
        const body = await req.json();
        const { name, description, imageUrl, seriesLocationId } = body;

        if (!name) {
            return errorResponse("Location name is required", 400);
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
            return NextResponse.json(updated);
        }

        return NextResponse.json(location);
    } catch (error) {
        console.error("[Locations API]", error);
        return errorResponse("Failed to create location", 500);
    }
}
