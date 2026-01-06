"use client";

import { Series } from "@/types/episode";
import type { Episode } from "@/types/episode";
import { SeriesAssetsPanel } from "./SeriesAssetsPanel";
import { PlotThreadLinker } from "./PlotThreadLinker";

interface AssetsTabProps {
    episode: Episode;
    seriesList: Series[];
    refreshEpisode: (background?: boolean) => Promise<void>;
}

export function AssetsTab({ episode, seriesList, refreshEpisode }: AssetsTabProps) {
    if (!episode.seriesId) return null;

    const linkedSeries = seriesList.find(s => s.id === episode.seriesId);
    if (!linkedSeries) return null;

    return (
        <div className="space-y-6">
            <div>
                <h3 className="text-lg font-semibold">系列资产</h3>
                <p className="text-sm text-muted-foreground">管理与 "{linkedSeries.name}" 系列同步的资产</p>
            </div>

            <SeriesAssetsPanel
                episode={episode}
                series={linkedSeries}
                onRefresh={refreshEpisode}
            />

            <div className="pt-4 border-t">
                <PlotThreadLinker episodeId={episode.id} seriesId={episode.seriesId} />
            </div>
        </div>
    );
}

