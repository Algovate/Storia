import type { EpisodeBrief } from "@/types/planning";

type BriefLinkShape = Pick<EpisodeBrief, "linkedEpisode">;

export function hasLinkedEpisode(brief: BriefLinkShape): boolean {
    return Boolean(brief.linkedEpisode?.id);
}

export function getLinkedEpisodeId(brief: BriefLinkShape): string | null {
    return brief.linkedEpisode?.id ?? null;
}
