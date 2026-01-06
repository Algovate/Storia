"use client";

import { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import { SeriesOutlinePanel } from "./SeriesOutlinePanel";
import { EpisodeBriefGrid } from "./EpisodeBriefGrid";
import { AutoSplitPanel } from "./AutoSplitPanel";
import { BatchProductionConsole } from "./BatchProductionConsole";
import { ConsistencyReportPanel } from "./ConsistencyReportPanel";
import { CollectionExportPanel } from "./CollectionExportPanel";
import { useEpisodeBriefs } from "@/hooks/useEpisodeBriefs";
import type { EpisodeBrief } from "@/types/planning";

interface SeriesPlanningTabProps {
    seriesId: string;
}

interface SeriesEpisode {
    id: string;
    name: string;
    story?: string | null;
    fullMovieUrl?: string | null;
    episodeNumber?: number;
    _count?: { panels: number };
}

export function SeriesPlanningTab({ seriesId }: SeriesPlanningTabProps) {
    const {
        briefs,
        isLoading,
        addBrief,
        deleteBrief,
        batchCreateEpisodes,
        refreshBriefs,
    } = useEpisodeBriefs({ seriesId });

    const [episodes, setEpisodes] = useState<SeriesEpisode[]>([]);
    const [episodesLoading, setEpisodesLoading] = useState(true);

    // Fetch episodes for batch production
    useEffect(() => {
        async function fetchEpisodes() {
            try {
                const res = await fetch(`/api/series/${seriesId}`);
                if (res.ok) {
                    const series = await res.json();
                    setEpisodes(series.episodes || []);
                }
            } catch (error) {
                console.error("Failed to fetch episodes:", error);
            } finally {
                setEpisodesLoading(false);
            }
        }
        fetchEpisodes();
    }, [seriesId]);

    const handleEditBrief = (brief: EpisodeBrief) => {
        // Todo: Open edit modal
        console.log("Edit brief", brief);
        alert(`编辑功能待实现: ${brief.synopsis}`);
    };

    const handleBriefsGenerated = (newBriefs: EpisodeBrief[]) => {
        console.log("New briefs generated:", newBriefs.length);
        refreshBriefs();
    };

    const handleProductionComplete = () => {
        // Refresh episodes after production completes
        fetch(`/api/series/${seriesId}`)
            .then(res => res.ok ? res.json() : null)
            .then(series => {
                if (series) {
                    setEpisodes(series.episodes || []);
                }
            });
    };

    // Transform episodes for BatchProductionConsole
    const consoleEpisodes = episodes.map(ep => ({
        id: ep.id,
        name: ep.name,
        story: ep.story,
        panelCount: ep._count?.panels || 0,
    }));

    return (
        <div className="space-y-8">
            <SeriesOutlinePanel seriesId={seriesId} />

            {/* AI Auto Split Panel */}
            <AutoSplitPanel
                seriesId={seriesId}
                onBriefsGenerated={handleBriefsGenerated}
            />

            {/* Episode Briefs Grid */}
            <div className="border-t pt-8">
                {isLoading ? (
                    <div className="flex justify-center py-8">
                        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                    </div>
                ) : (
                    <EpisodeBriefGrid
                        briefs={briefs}
                        seriesId={seriesId}
                        onAddBrief={addBrief}
                        onEditBrief={handleEditBrief}
                        onDeleteBrief={deleteBrief}
                        onBatchCreate={batchCreateEpisodes}
                        onBriefsUpdated={refreshBriefs}
                    />
                )}
            </div>

            {/* Batch Production Console */}
            {!episodesLoading && episodes.length > 0 && (
                <div className="border-t pt-8">
                    <BatchProductionConsole
                        seriesId={seriesId}
                        episodes={consoleEpisodes}
                        onComplete={handleProductionComplete}
                    />
                </div>
            )}

            {/* Consistency Report Panel */}
            <div className="border-t pt-8">
                <ConsistencyReportPanel seriesId={seriesId} />
            </div>

            {/* Collection Export Panel */}
            {!episodesLoading && episodes.length > 0 && (
                <div className="border-t pt-8">
                    <CollectionExportPanel
                        seriesId={seriesId}
                        episodes={episodes.map(ep => ({
                            id: ep.id,
                            name: ep.name,
                            fullMovieUrl: ep.fullMovieUrl,
                            episodeNumber: ep.episodeNumber,
                        }))}
                    />
                </div>
            )}
        </div>
    );
}
