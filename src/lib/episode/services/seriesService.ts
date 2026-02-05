import prisma from "@/lib/infra/db";
import { SeriesCharacter, SeriesLocation, SeriesItem } from "@prisma/client";

export class SeriesService {
    /**
     * Clone series-level assets into an episode to bootstrap it.
     * Currently clones characters (with reference images) and links them back to their series templates.
     */


    /**
     * Build a name->SeriesCharacter map for quick lookups when binding episodes to series assets.
     */
    static async getSeriesCharacterMap(seriesId?: string | null): Promise<Map<string, SeriesCharacter>> {
        if (!seriesId) {
            return new Map();
        }

        const seriesCharacters = await prisma.seriesCharacter.findMany({
            where: { seriesId },
            include: { defaultForm: true } // Include default form to get reference images
        });
        return new Map(seriesCharacters.map((char) => [char.name, char]));
    }

    static async getSeriesLocationMap(seriesId?: string | null): Promise<Map<string, SeriesLocation>> {
        if (!seriesId) {
            return new Map();
        }
        const locations = await prisma.seriesLocation.findMany({ where: { seriesId } });
        return new Map(locations.map((loc) => [loc.name, loc]));
    }

    static async getSeriesItemMap(seriesId?: string | null): Promise<Map<string, SeriesItem>> {
        if (!seriesId) {
            return new Map();
        }
        const items = await prisma.seriesItem.findMany({ where: { seriesId } });
        return new Map(items.map((item) => [item.name, item]));
    }
}
