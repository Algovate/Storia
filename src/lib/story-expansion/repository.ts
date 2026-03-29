import prisma from "@/lib/infra/db";

export interface ExpandStoryBriefRecord {
    id: string;
    seriesId: string;
    outlineId: string;
    episodeNumber: number;
    arcId: string | null;
    sourceChapterIds: unknown;
    title: string | null;
    synopsis: string;
    goal: string | null;
    hook: string | null;
    cliffhanger: string | null;
    focusCharacters: unknown;
}

export interface ExpandStoryOutlineRecord {
    parsedArcs: unknown;
    parsedChapters: unknown;
    episodeBriefs: Array<{
        id: string;
        episodeNumber: number;
        arcId: string | null;
        sourceChapterIds: unknown;
    }>;
}

export interface ExpandStorySeriesRecord {
    name: string;
    description: string | null;
    stylePreset: string | null;
    toneGuideline: string | null;
    terminology: unknown;
    panelingStrategy: string | null;
    targetDuration: number | null;
    characters: Array<{
        name: string;
        description: string | null;
        appearance: string | null;
        clothing: string | null;
        personality: string | null;
        gender: string | null;
    }>;
    locations: Array<{
        name: string;
        description: string | null;
        setting: string | null;
        mood: string | null;
    }>;
    items: Array<{
        name: string;
        description: string | null;
        category: string | null;
    }>;
}

export async function findBriefForSeries(
    briefId: string,
    seriesId: string
): Promise<ExpandStoryBriefRecord | null> {
    return prisma.episodeBrief.findFirst({
        where: {
            id: briefId,
            seriesId,
        },
        select: {
            id: true,
            seriesId: true,
            outlineId: true,
            episodeNumber: true,
            arcId: true,
            sourceChapterIds: true,
            title: true,
            synopsis: true,
            goal: true,
            hook: true,
            cliffhanger: true,
            focusCharacters: true,
        },
    });
}

export async function findOutlineForExpansion(outlineId: string): Promise<ExpandStoryOutlineRecord | null> {
    return prisma.seriesOutline.findUnique({
        where: { id: outlineId },
        select: {
            parsedArcs: true,
            parsedChapters: true,
            episodeBriefs: {
                select: {
                    id: true,
                    episodeNumber: true,
                    arcId: true,
                    sourceChapterIds: true,
                },
            },
        },
    });
}

export async function findSeriesForExpansion(seriesId: string): Promise<ExpandStorySeriesRecord | null> {
    return prisma.series.findUnique({
        where: { id: seriesId },
        select: {
            name: true,
            description: true,
            stylePreset: true,
            toneGuideline: true,
            terminology: true,
            panelingStrategy: true,
            targetDuration: true,
            characters: {
                select: {
                    name: true,
                    description: true,
                    appearance: true,
                    clothing: true,
                    personality: true,
                    gender: true,
                },
            },
            locations: {
                select: {
                    name: true,
                    description: true,
                    setting: true,
                    mood: true,
                },
            },
            items: {
                select: {
                    name: true,
                    description: true,
                    category: true,
                },
            },
        },
    });
}

export async function findPreviousEpisodeContext(seriesId: string, episodeNumber: number): Promise<{
    synopsis?: string;
    rawText?: string;
}> {
    const previousBrief = await prisma.episodeBrief.findFirst({
        where: {
            seriesId,
            episodeNumber: episodeNumber - 1,
        },
        select: {
            synopsis: true,
            episodeId: true,
        },
    });

    if (!previousBrief) return {};

    if (previousBrief.episodeId) {
        const previousEpisode = await prisma.episode.findUnique({
            where: { id: previousBrief.episodeId },
            select: {
                story: {
                    select: {
                        rawText: true,
                    },
                },
            },
        });

        if (previousEpisode?.story?.rawText) {
            return { rawText: previousEpisode.story.rawText };
        }
    }

    if (previousBrief.synopsis) {
        return { synopsis: previousBrief.synopsis };
    }

    return {};
}
