import prisma from "@/lib/infra/db";
import { errorResponse, notFoundResponse } from "@/lib/api/utils";
import { z } from "zod";
import { Prisma } from "@prisma/client";

// Re-using the schema definition for types, though typically schemas might also be shared if strict validation is needed across multiple files
// For now, we define a partial interface for the update data
export interface LocationUpdateData {
    description?: string | null;
    setting?: string | null;
    mood?: string | null;
    locationName?: string | null;
    [key: string]: unknown;
}

/**
 * Validates existence of location and returns it. 
 * If validation fails (not found, wrong episode, etc), returns an error response object.
 */
export async function validateAndFetchLocation(episodeId: string, locationId: string) {
    const location = await prisma.episodeLocation.findFirst({
        where: { id: locationId, episodeId },
    });

    if (location) {
        return { location };
    }

    // Error handling logic for missing location
    // Check if location exists but belongs to a different episode
    const locationAnywhere = await prisma.episodeLocation.findUnique({
        where: { id: locationId },
        select: { id: true, episodeId: true, name: true },
    });

    if (locationAnywhere) {
        console.log(`[generate-location] Location exists but belongs to different episode: locationId=${locationId}, belongsTo=${locationAnywhere.episodeId}, requestedFor=${episodeId}`);
        return { response: errorResponse(`Location "${locationAnywhere.name}" belongs to a different episode`, 400) };
    }

    // Check if it's a series location that needs to be promoted
    const seriesLocation = await prisma.seriesLocation.findUnique({
        where: { id: locationId },
        select: { id: true, name: true },
    });

    if (seriesLocation) {
        console.log(`[generate-location] Location ID is a series location, not an episode location: locationId=${locationId}`);
        return { response: errorResponse(`Location "${seriesLocation.name}" is a series location. Please use it in this episode first to create an episode location.`, 400) };
    }

    // Check if it's a scene ID (common mistake - scene IDs being passed instead of location IDs)
    const scene = await prisma.scene.findFirst({
        where: { id: locationId },
        include: {
            story: {
                select: { episodeId: true }
            }
        }
    });

    if (scene) {
        const sceneEpisodeId = scene.story?.episodeId;
        if (sceneEpisodeId === episodeId) {
            console.log(`[generate-location] Location ID is actually a scene ID: locationId=${locationId}, sceneId=${locationId}, episodeId=${episodeId}`);
            return {
                response: errorResponse(
                    `The provided ID is a scene ID, not a location ID. Scenes cannot generate location images directly. ` +
                    `Please use the scene's linked location (episodeLocationId) or create a location first.`,
                    400
                )
            };
        } else {
            console.log(`[generate-location] Scene ID belongs to different episode: locationId=${locationId}, sceneEpisodeId=${sceneEpisodeId}, requestedFor=${episodeId}`);
            return { response: errorResponse(`Scene belongs to a different episode`, 400) };
        }
    }

    console.log(`[generate-location] Location not found anywhere: locationId=${locationId}, episodeId=${episodeId}`);
    return { response: notFoundResponse("EpisodeLocation") };
}

/**
 * Updates location details in DB if request fields are provided
 * Allows explicit null values to clear fields (unlike || undefined which converts null to undefined)
 */
export async function updateLocationDetails(
    locationId: string,
    requestData: LocationUpdateData
) {
    if (requestData.description !== undefined || requestData.setting !== undefined ||
        requestData.mood !== undefined || requestData.locationName !== undefined) {
        // Build update data object, only including fields that are explicitly provided (not undefined)
        // This allows null values to be set explicitly to clear nullable fields
        // Note: name is required (String), so we only update it if a non-null value is provided
        const updateData: Prisma.EpisodeLocationUpdateInput = {};

        if (requestData.locationName !== undefined) {
            // name is required, so only update if not null
            if (requestData.locationName !== null) {
                updateData.name = requestData.locationName;
            }
        }
        if (requestData.description !== undefined) {
            updateData.description = requestData.description; // Can be null to clear
        }
        if (requestData.setting !== undefined) {
            updateData.setting = requestData.setting; // Can be null to clear
        }
        if (requestData.mood !== undefined) {
            updateData.mood = requestData.mood; // Can be null to clear
        }

        await prisma.episodeLocation.update({
            where: { id: locationId },
            data: updateData,
        });
    }
}
