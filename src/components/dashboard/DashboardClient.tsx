"use client";

import { useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { CalendarDays, Layout, Layers, Plus, Sparkles } from "lucide-react";
import { Button } from "@/components/ui";
import { PageContainer } from "@/components/layout";
import { EpisodeToolbar } from "@/components/episode/EpisodeToolbar";
import { EpisodeCard } from "@/components/episode/EpisodeCard";
import { EpisodeListCard } from "@/components/episode/EpisodeListCard";
import { BatchActions } from "@/components/episode/BatchActions";
import { useEpisodeFilters } from "@/hooks/useEpisodeFilters";
import type { DashboardData } from "@/lib/episode/dashboard";
import { SimpleStats } from "./SimpleStats";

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

    const latestEpisode = episodes[0];
    const inProgressCount = stats.inProgressCount;

    return (
        <main className="relative overflow-hidden">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(14,165,233,0.16),_transparent_55%)]" />
            <div className="pointer-events-none absolute -left-24 top-32 h-72 w-72 rounded-full bg-[radial-gradient(circle,_rgba(14,165,233,0.2),_transparent_70%)] blur-3xl" />
            <div className="pointer-events-none absolute -right-40 top-10 h-80 w-80 rounded-full bg-[radial-gradient(circle,_rgba(16,185,129,0.16),_transparent_70%)] blur-3xl" />

            <PageContainer maxWidth="full" className="relative space-y-10 py-10">
                <section className="space-y-6">
                    <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                        <div className="max-w-2xl space-y-4">
                            <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
                                <Sparkles className="h-4 w-4" />
                                工作台 · 生产总览
                            </div>
                            <div className="space-y-2">
                                <h1 className="text-3xl font-semibold tracking-tight font-serif">
                                    今天继续推进你的故事宇宙
                                </h1>
                                <p className="text-muted-foreground">
                                    聚焦最重要的剧集、待处理任务和关键指标，让创作节奏始终可控。
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-3">
                                <Link href="/episodes/new">
                                    <Button className="gap-2 shadow-lg shadow-primary/20">
                                        <Plus className="h-4 w-4" />
                                        新建剧集
                                    </Button>
                                </Link>
                                {latestEpisode && (
                                    <Link href={`/episodes/${latestEpisode.id}?redirect=true`}>
                                        <Button variant="outline" className="gap-2">
                                            <Layout className="h-4 w-4" />
                                            继续上次创作
                                        </Button>
                                    </Link>
                                )}
                            </div>
                        </div>

                        <div className="grid w-full max-w-xl gap-4 sm:grid-cols-2">
                            <div className="rounded-2xl border bg-card/70 p-4 shadow-sm">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs text-muted-foreground">待推进剧集</p>
                                        <p className="text-2xl font-semibold mt-2">{inProgressCount}</p>
                                    </div>
                                    <div className="h-10 w-10 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
                                        <CalendarDays className="h-5 w-5" />
                                    </div>
                                </div>
                                <p className="text-xs text-muted-foreground mt-3">
                                    选择一个进行中的项目，继续完成镜头与音画生成。
                                </p>
                            </div>
                            <div className="rounded-2xl border bg-card/70 p-4 shadow-sm">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className="text-xs text-muted-foreground">已配置系列</p>
                                        <p className="text-2xl font-semibold mt-2">{series.length}</p>
                                    </div>
                                    <div className="h-10 w-10 rounded-2xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                                        <Layers className="h-5 w-5" />
                                    </div>
                                </div>
                                <p className="text-xs text-muted-foreground mt-3">
                                    建议每个系列都保持稳定的视觉与角色设定模板。
                                </p>
                            </div>
                        </div>
                    </div>

                    <SimpleStats stats={stats} seriesCount={series.length} />
                </section>

                <div className="space-y-4 is-entry-animate">
                    <section className="min-w-0 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                                <div className="p-2 rounded-xl bg-primary/10 text-primary">
                                    <Layout className="h-5 w-5" />
                                </div>
                                <div>
                                    <h2 className="text-lg font-semibold">剧集工作流</h2>
                                    <p className="text-xs text-muted-foreground">筛选、批量操作与分镜入口集中管理</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <Button
                                    size="sm"
                                    variant={isBatchMode ? "default" : "outline"}
                                    onClick={() => {
                                        setIsBatchMode((prev) => !prev);
                                        if (isBatchMode) {
                                            handleClearSelection();
                                        }
                                    }}
                                >
                                    {isBatchMode ? "退出批量" : "批量操作"}
                                </Button>
                                <Link href="/episodes/new">
                                    <Button size="sm" className="gap-2 shadow-sm">
                                        <Plus className="h-4 w-4" />
                                        新建剧集
                                    </Button>
                                </Link>
                            </div>
                        </div>

                        <div className="space-y-6 rounded-2xl border bg-card/70 p-6 min-h-[500px] shadow-sm">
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

                            {isBatchMode && (
                                <BatchActions
                                    selectedIds={selectedIds}
                                    onSelectionChange={setSelectedIds}
                                    onClearSelection={handleClearSelection}
                                    totalCount={filteredEpisodes.length}
                                />
                            )}

                            {filteredEpisodes.length === 0 ? (
                                <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed py-16 text-center">
                                    <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                                        <Layout className="h-5 w-5" />
                                    </div>
                                    <p className="text-sm text-muted-foreground">{emptyStateMessage}</p>
                                    <Link href="/episodes/new">
                                        <Button size="sm" className="gap-2">
                                            <Plus className="h-4 w-4" />
                                            创建剧集
                                        </Button>
                                    </Link>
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
    );
}
