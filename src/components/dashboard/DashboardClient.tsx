"use client";

import { useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { Plus, Layout } from "lucide-react";
import { Button } from "@/components/ui";
import { PageContainer } from "@/components/layout";
import { SimpleStats } from "./SimpleStats";
import { EpisodeToolbar } from "@/components/episode/EpisodeToolbar";
import { EpisodeCard } from "@/components/episode/EpisodeCard";
import { EpisodeListCard } from "@/components/episode/EpisodeListCard";
import { BatchActions } from "@/components/episode/BatchActions";
import { DashboardToastProvider } from "@/app/DashboardToastProvider";
import { useEpisodeFilters } from "@/hooks/useEpisodeFilters";
import type { DashboardData } from "@/lib/dashboard";

interface DashboardClientProps {
    data: DashboardData;
}

export function DashboardClient({ data }: DashboardClientProps) {
    const { episodes, series, stats } = data;

    // -- Episodes State & Filters --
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

    // -- Selection Logic --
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
        <DashboardToastProvider>
            <main className="py-8">
                <PageContainer maxWidth="full" className="space-y-8">
                    {/* Stats Overview */}
                    <section>
                        <SimpleStats stats={stats} seriesCount={series.length} />
                    </section>

                    <div className="space-y-4 is-entry-animate">
                        {/* Main Content: Episodes */}
                        <section className="min-w-0 space-y-4">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                    <div className="p-1.5 rounded-md bg-primary/10 text-primary">
                                        <Layout className="h-4 w-4" />
                                    </div>
                                    <h2 className="text-lg font-semibold">剧集管理</h2>
                                </div>
                                <Link href="/episodes/new">
                                    <Button size="sm" className="gap-2 shadow-sm">
                                        <Plus className="h-4 w-4" />
                                        新建剧集
                                    </Button>
                                </Link>
                            </div>

                            <div className="space-y-6 bg-card/50 border rounded-xl p-6 min-h-[500px]">
                                {/* Toolbar - Series dropdown enabled */}
                                <EpisodeToolbar
                                    filters={filters}
                                    seriesOptions={series.map(s => ({ value: s.id, label: s.name }))}
                                    onSearchChange={updateSearch}
                                    onStatusChange={updateStatus}
                                    onModeChange={updateMode}
                                    onSeriesChange={(id) => updateSeriesId(id || undefined)}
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
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-6">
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
                                                    priority={index < 4}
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
                        </section>
                    </div>
                </PageContainer>
            </main>
        </DashboardToastProvider>
    );
}
