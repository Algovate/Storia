import prisma from "@/lib/infra/db";

type LinkedEpisodeSummary = {
    id: string;
    status: string;
    thumbnailUrl: string | null;
};

type BriefRow = {
    id: string;
    episodeId: string | null;
    [key: string]: unknown;
};

export async function listSeriesBriefsWithLinkedEpisodes(seriesId: string): Promise<{
    briefs: Array<BriefRow & { linkedEpisode: LinkedEpisodeSummary | null }>;
    healedOrphanLinkCount: number;
}> {
    const briefs = await prisma.episodeBrief.findMany({
        where: { seriesId },
        orderBy: { episodeNumber: "asc" },
    });

    const episodeIds = Array.from(
        new Set(briefs.map((brief) => brief.episodeId).filter((id): id is string => Boolean(id)))
    );

    const episodes = episodeIds.length
        ? await prisma.episode.findMany({
            where: { id: { in: episodeIds } },
            select: { id: true, status: true, thumbnailUrl: true },
        })
        : [];

    const episodeMap = new Map(episodes.map((episode) => [episode.id, episode]));
    const orphanBriefIds = briefs
        .filter((brief) => Boolean(brief.episodeId && !episodeMap.has(brief.episodeId)))
        .map((brief) => brief.id);

    if (orphanBriefIds.length > 0) {
        await prisma.episodeBrief.updateMany({
            where: { id: { in: orphanBriefIds } },
            data: { episodeId: null },
        });
    }

    const orphanIdSet = new Set(orphanBriefIds);
    const hydratedBriefs = briefs.map((brief) => {
        const normalizedEpisodeId = orphanIdSet.has(brief.id) ? null : brief.episodeId;
        return {
            ...brief,
            episodeId: normalizedEpisodeId,
            linkedEpisode: normalizedEpisodeId ? episodeMap.get(normalizedEpisodeId) ?? null : null,
        };
    });

    return {
        briefs: hydratedBriefs,
        healedOrphanLinkCount: orphanBriefIds.length,
    };
}
