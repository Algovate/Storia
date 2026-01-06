import prisma from "@/lib/db";
import { SeriesCharacter, SeriesLocation } from "@prisma/client";

export class SeriesService {
    /**
     * Clone series-level assets into an episode to bootstrap it.
     * Currently clones characters (with reference images) and links them back to their series templates.
     */
    static async cloneSeriesAssetsToEpisode(seriesId: string, episodeId: string) {
        const [seriesCharacters, existingCharacters] = await Promise.all([
            prisma.seriesCharacter.findMany({ where: { seriesId } }),
            prisma.character.count({ where: { episodeId } }),
        ]);

        if (!seriesCharacters.length) {
            return { charactersCloned: 0 };
        }

        // Avoid duplicating characters if the episode already has data
        if (existingCharacters > 0) {
            return { charactersCloned: 0 };
        }

        await prisma.$transaction(async (tx) => {
            for (const [index, char] of seriesCharacters.entries()) {
                await tx.character.create({
                    data: {
                        episodeId,
                        name: char.name,
                        description: char.description,
                        appearance: char.appearance,
                        clothing: char.clothing,
                        colors: char.colors,
                        personality: char.personality,
                        gender: char.gender,
                        ageRange: char.ageRange,
                        profession: char.profession,
                        storyRole: char.storyRole,
                        background: char.background,
                        voiceConfig: char.voiceConfig,
                        isMain: index === 0,
                        seriesCharacterId: char.id,
                        referenceImage: char.imageUrl
                            ? {
                                  create: {
                                      imageUrl: char.imageUrl,
                                      thumbnailUrl: char.thumbnailUrl || undefined,
                                      imageData: char.imageData || undefined,
                                      isConfirmed: char.isConfirmed,
                                  },
                              }
                            : undefined,
                    },
                });
            }
        });

        return { charactersCloned: seriesCharacters.length };
    }

    /**
     * Build a name->SeriesCharacter map for quick lookups when binding episodes to series assets.
     * @deprecated Use cloneSeriesAssetsToEpisode instead
     */
    static async cloneSeriesAssetsToProject(seriesId: string, episodeId: string) {
        return this.cloneSeriesAssetsToEpisode(seriesId, episodeId);
    }

    /**
     * Build a name->SeriesCharacter map for quick lookups when binding episodes to series assets.
     */
    static async getSeriesCharacterMap(seriesId?: string | null): Promise<Map<string, SeriesCharacter>> {
        if (!seriesId) {
            return new Map();
        }

        const seriesCharacters = await prisma.seriesCharacter.findMany({ where: { seriesId } });
        return new Map(seriesCharacters.map((char) => [char.name, char]));
    }

    static async getSeriesLocationMap(seriesId?: string | null): Promise<Map<string, SeriesLocation>> {
        if (!seriesId) {
            return new Map();
        }
        const locations = await prisma.seriesLocation.findMany({ where: { seriesId } });
        return new Map(locations.map((loc) => [loc.name, loc]));
    }
}
