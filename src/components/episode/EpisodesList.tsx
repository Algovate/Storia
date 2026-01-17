"use client";

import { useState, useCallback, useMemo } from "react";
import { EpisodeCard } from "./EpisodeCard";
import { EpisodeListCard } from "./EpisodeListCard";
import { EpisodeToolbar } from "./EpisodeToolbar";
import { BatchActions } from "./BatchActions";
import { useEpisodeFilters } from "@/hooks/useEpisodeFilters";
import type { EpisodeWithCounts } from "@/types/episodeFilters";
import type { SeriesWithCounts } from "@/lib/episode/dashboard";

interface EpisodesListProps {
    episodes: EpisodeWithCounts[];
    seriesList?: SeriesWithCounts[];
}

export function EpisodesList({ episodes, seriesList = [] }: EpisodesListProps) {
    const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [isBatchMode, setIsBatchMode] = useState(false);

    const {
        filters,
        filteredEpisodes,
        updateSearch,
        updateStatus,
        updateMode,
        updateSeriesId,
        updateSort,
        resetFilters,
    } = useEpisodeFilters(episodes);

    const seriesOptions = useMemo(() => {
        const options = [{ value: "all", label: "全部系列" }];
        seriesList.forEach(series => {
            options.push({ value: series.id, label: series.name });
        });
        return options;
    }, [seriesList]);

    const handleSelect = useCallback((id: string, selected: boolean) => {
        setSelectedIds(prev => {
            const newSelection = new Set(prev);
            if (selected) {
                newSelection.add(id);
            } else {
                newSelection.delete(id);
            }
            return newSelection;
        });
    }, []);



    const handleClearSelection = useCallback(() => {
        setSelectedIds(new Set());
        setIsBatchMode(false);
    }, []);

    const emptyStateMessage = useMemo(() => {
        return episodes.length === 0
            ? "还没有剧集，创建第一个剧集开始吧"
            : "没有找到匹配的剧集";
    }, [episodes.length]);

    return (
        <div className="space-y-6">
            {/* Toolbar */}
            <EpisodeToolbar
                filters={filters}
                seriesOptions={seriesOptions}
                onSearchChange={updateSearch}
                onStatusChange={updateStatus}
                onModeChange={updateMode}
                onSeriesChange={updateSeriesId}
                onSortChange={updateSort}
                viewMode={viewMode}
                onViewModeChange={setViewMode}
                onResetFilters={resetFilters}
                resultCount={filteredEpisodes.length}
                totalCount={episodes.length}
            />

            {/* Batch Actions */}
            {isBatchMode && (
                <BatchActions
                    selectedIds={selectedIds}
                    onSelectionChange={setSelectedIds}
                    onClearSelection={handleClearSelection}
                    totalCount={filteredEpisodes.length}
                />
            )}

            {/* Episodes List */}
            {filteredEpisodes.length === 0 ? (
                <div className="text-center py-12">
                    <p className="text-muted-foreground">
                        {emptyStateMessage}
                    </p>
                </div>
            ) : viewMode === "grid" ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
                    {filteredEpisodes.map((episode, index) => (
                        <div
                            key={episode.id}
                            className="h-auto animate-in slide-up"
                            style={{ animationDelay: `${index * 50}ms` }}
                        >
                            <EpisodeCard
                                episode={episode}
                                panelCount={episode.panelCount}
                                characterCount={episode.characterCount}
                                sceneCount={episode.sceneCount}
                                isSelected={selectedIds.has(episode.id)}
                                onSelect={isBatchMode ? handleSelect : undefined}
                            />
                        </div>
                    ))}
                </div>
            ) : (
                <div className="space-y-3">
                    {filteredEpisodes.map((episode, index) => (
                        <div
                            key={episode.id}
                            className="animate-in slide-up"
                            style={{ animationDelay: `${index * 30}ms` }}
                        >
                            <EpisodeListCard
                                episode={episode}
                                panelCount={episode.panelCount}
                                characterCount={episode.characterCount}
                                sceneCount={episode.sceneCount}
                            />
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

