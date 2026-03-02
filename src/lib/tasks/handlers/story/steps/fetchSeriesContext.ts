
import prisma from "@/lib/infra/db";
import { type ParseMetrics } from "../common";

export async function fetchSeriesContext(
    episodeId: string,
    seriesId: string | null,
    onProgress?: (progress: number, message: string, feedbackData?: Record<string, unknown>, metrics?: ParseMetrics) => void | Promise<void>,
    metrics: ParseMetrics = {}
) {
    const seriesContextStartTime = Date.now();
    let seriesContext = undefined;

    if (seriesId) {
        if (onProgress) {
            await onProgress(20, "获取系列上下文", undefined, metrics);
        }

        const [seriesCharacters, seriesLocations, seriesItems] = await Promise.all([
            prisma.seriesCharacter.findMany({
                where: { seriesId: seriesId },
                select: {
                    name: true,
                    description: true,
                    appearance: true,
                    forms: {
                        select: {
                            name: true,
                            description: true,
                            appearance: true,
                            clothing: true,
                            colors: true,
                            isDefault: true,
                        },
                        orderBy: { order: "asc" }
                    }
                }
            }),
            prisma.seriesLocation.findMany({
                where: { seriesId: seriesId },
                select: { name: true, description: true, setting: true }
            }),
            prisma.seriesItem.findMany({
                where: { seriesId: seriesId },
                select: { name: true, description: true, category: true }
            }),
        ]);

        if (seriesCharacters.length > 0 || seriesLocations.length > 0 || seriesItems.length > 0) {
            seriesContext = {
                characters: seriesCharacters,
                locations: seriesLocations,
                items: seriesItems.map((i) => ({
                    name: i.name,
                    description: i.description,
                    type: i.category,
                })),
            };

            // Update progress with series context info
            metrics.seriesContextTime = Date.now() - seriesContextStartTime;
            if (onProgress) {
                await onProgress(20, "获取系列上下文", {
                    seriesContext: {
                        characters: seriesContext.characters.length,
                        locations: seriesContext.locations.length,
                        items: seriesContext.items.length,
                    }
                }, metrics);
            }
        } else {
            metrics.seriesContextTime = Date.now() - seriesContextStartTime;
        }
    } else {
        metrics.seriesContextTime = Date.now() - seriesContextStartTime;
    }

    return seriesContext;
}
