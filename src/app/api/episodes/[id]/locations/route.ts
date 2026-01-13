import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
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
        const { name, description, seriesLocationId } = body;

        if (!name) {
            return errorResponse("Location name is required", 400);
        }

        // Use findOrCreate to avoid duplicates
        const location = await LocationService.findOrCreateLocation(episodeId, name, seriesLocationId);

        // Check if we need to update description (if it was just created or empty)
        if (description && (!location.description || location.description.startsWith("Location derived"))) {
            await prisma.episodeLocation.update({
                where: { id: location.id },
                data: { description }
            });
            location.description = description;
        }

        return NextResponse.json(location);
    } catch (error) {
        console.error("[Locations API]", error);
        return errorResponse("Failed to create location", 500);
    }
}
