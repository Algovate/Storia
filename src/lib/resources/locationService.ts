import { prisma } from "@/lib/infra/db";
import type { EpisodeLocation } from "@prisma/client";

export class LocationService {
    /**
     * Find or create an EpisodeLocation for a given setting string.
     * If a location with the same name (case-insensitive) exists for the episode, return it.
     * Otherwise, create a new one.
     */
    static async findOrCreateLocation(
        episodeId: string,
        setting: string,
        seriesLocationId?: string,
        imageUrl?: string
    ): Promise<EpisodeLocation> {
        const normalizedName = setting.trim();

        // Try to find existing location
        const existing = await prisma.episodeLocation.findFirst({
            where: {
                episodeId,
                name: normalizedName, // Exact match for now, could be fuzzy
            },
        });

        if (existing) {
            // If we have a seriesLocationId but the existing one doesn't, we might want to link it?
            // For now, let's just return the existing one to be safe/idempotent.
            return existing;
        }

        // If we have a seriesLocationId but no imageUrl, try to get it from the series location
        let finalImageUrl = imageUrl;
        if (seriesLocationId && !finalImageUrl) {
            const seriesLocation = await prisma.seriesLocation.findUnique({
                where: { id: seriesLocationId },
                select: { imageUrl: true, thumbnailUrl: true },
            });
            if (seriesLocation?.imageUrl) {
                finalImageUrl = seriesLocation.imageUrl;
            }
        }

        // Create new location
        return await prisma.episodeLocation.create({
            data: {
                episodeId,
                name: normalizedName,
                setting: normalizedName,
                description: `Location derived from scene setting: ${normalizedName}`,
                seriesLocationId: seriesLocationId || undefined,
                imageUrl: finalImageUrl || undefined,
            },
        });
    }

    /**
     * Get all locations for an episode
     */
    static async getEpisodeLocations(episodeId: string): Promise<EpisodeLocation[]> {
        return await prisma.episodeLocation.findMany({
            where: { episodeId },
            orderBy: { name: 'asc' },
            include: {
                _count: {
                    select: { scenes: true }
                }
            }
        });
    }

    /**
     * Update a location's reference image
     */
    static async updateLocationImage(locationId: string, imageUrl: string, imageData?: Buffer) {
        return await prisma.episodeLocation.update({
            where: { id: locationId },
            data: {
                imageUrl,
                imageData: imageData as any,
                isConfirmed: true,
            },
        });
    }
}
