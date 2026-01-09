"use client";

import { useState, useEffect, useCallback } from "react";
import { Loader2, Clapperboard, ShieldCheck, FolderDown, RefreshCw, Film } from "lucide-react";
import { Button } from "@/components/ui";
import { BatchProductionConsole } from "./BatchProductionConsole";
import { ConsistencyReportPanel } from "./ConsistencyReportPanel";
import { CollectionExportPanel } from "./CollectionExportPanel";
import { BatchSeriesLinkPanel } from "./BatchSeriesLinkPanel";

interface ProductionDashboardProps {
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

export function ProductionDashboard({ seriesId }: ProductionDashboardProps) {
    const [episodes, setEpisodes] = useState<SeriesEpisode[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const fetchEpisodes = useCallback(async () => {
        setIsLoading(true);
        try {
            const res = await fetch(`/api/series/${seriesId}`);
            if (res.ok) {
                const series = await res.json();
                setEpisodes(series.episodes || []);
            }
        } catch (error) {
            console.error("Failed to fetch episodes:", error);
        } finally {
            setIsLoading(false);
        }
    }, [seriesId]);

    useEffect(() => {
        fetchEpisodes();
    }, [fetchEpisodes]);

    const handleProductionComplete = () => {
        fetchEpisodes();
    };

    // Transform episodes for batch console
    const consoleEpisodes = episodes.map((ep) => ({
        id: ep.id,
        name: ep.name,
        story: ep.story,
        panelCount: ep._count?.panels || 0,
    }));

    // Episodes with video for collection export
    const exportableEpisodes = episodes.map((ep) => ({
        id: ep.id,
        name: ep.name,
        fullMovieUrl: ep.fullMovieUrl,
        episodeNumber: ep.episodeNumber,
    }));

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-96">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
        );
    }

    if (episodes.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center h-96 text-center">
                <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mb-4">
                    <Clapperboard className="h-8 w-8 text-muted-foreground" />
                </div>
                <h3 className="font-medium text-lg mb-2">尚无剧集</h3>
                <p className="text-sm text-muted-foreground max-w-md">
                    请先在「大纲规划」中创建分集规划并生成剧集，然后再使用生产工具
                </p>
            </div>
        );
    }

    // Count stats
    const totalEpisodes = episodes.length;
    const episodesWithPanels = episodes.filter((ep) => (ep._count?.panels || 0) > 0).length;
    const episodesWithVideo = episodes.filter((ep) => ep.fullMovieUrl).length;

    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            {/* Header Stats */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
                        <Clapperboard className="h-6 w-6 text-primary" />
                        生产控制台
                    </h2>
                    <p className="text-muted-foreground mt-1">
                        一站式管理剧集生产、质量检查与成品导出
                    </p>
                </div>
                <Button variant="outline" onClick={fetchEpisodes} disabled={isLoading} className="gap-2">
                    <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
                    刷新数据
                </Button>
            </div>

            {/* Quick Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="p-6 rounded-xl border bg-gradient-to-br from-card to-muted/50 shadow-sm relative overflow-hidden group">
                    <div className="relative z-10">
                        <div className="text-3xl font-bold text-foreground mb-1">{totalEpisodes}</div>
                        <div className="text-sm font-medium text-muted-foreground">总剧集数</div>
                    </div>
                    <Clapperboard className="absolute right-4 bottom-4 h-12 w-12 text-primary/5 group-hover:text-primary/10 transition-colors" />
                </div>
                <div className="p-6 rounded-xl border bg-gradient-to-br from-card to-muted/50 shadow-sm relative overflow-hidden group">
                    <div className="relative z-10">
                        <div className="text-3xl font-bold text-green-600 mb-1">{episodesWithPanels}</div>
                        <div className="text-sm font-medium text-muted-foreground">已有分镜</div>
                    </div>
                    <div className="absolute right-4 bottom-4 h-12 w-12 text-green-500/5 group-hover:text-green-500/10 transition-colors">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-full h-full"><rect width="18" height="18" x="3" y="3" rx="2" /><path d="M3 9h18" /><path d="M9 21V9" /></svg>
                    </div>
                </div>
                <div className="p-6 rounded-xl border bg-gradient-to-br from-card to-muted/50 shadow-sm relative overflow-hidden group">
                    <div className="relative z-10">
                        <div className="text-3xl font-bold text-blue-600 mb-1">{episodesWithVideo}</div>
                        <div className="text-sm font-medium text-muted-foreground">已生成视频</div>
                    </div>
                    <Film className="absolute right-4 bottom-4 h-12 w-12 text-blue-500/5 group-hover:text-blue-500/10 transition-colors" />
                </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-8 items-start">

                {/* Main Pipeline Column (2/3) */}
                <div className="xl:col-span-2 space-y-6">
                    <div className="flex items-center gap-2 mb-2">
                        <div className="h-6 w-1 rounded-full bg-primary" />
                        <h3 className="font-semibold text-lg">生产流水线</h3>
                    </div>

                    {/* Batch Series Link - New Section */}
                    <BatchSeriesLinkPanel
                        seriesId={seriesId}
                        onComplete={fetchEpisodes}
                    />

                    {/* Batch Production */}
                    <div className="pt-6 border-t">
                        <BatchProductionConsole
                            seriesId={seriesId}
                            episodes={consoleEpisodes}
                            onComplete={handleProductionComplete}
                        />
                    </div>


                    {/* Collection Export - Always show */}
                    <div className="pt-6 border-t">
                        <CollectionExportPanel seriesId={seriesId} episodes={exportableEpisodes} />
                    </div>
                </div>

                {/* Quality & Insights Column (1/3) */}
                <div className="space-y-6">
                    <div className="flex items-center gap-2 mb-2">
                        <div className="h-6 w-1 rounded-full bg-green-500" />
                        <h3 className="font-semibold text-lg">质量监控</h3>
                    </div>

                    <ConsistencyReportPanel seriesId={seriesId} />

                    {/* Tips Card */}
                    <div className="p-5 rounded-xl border bg-blue-50/50 dark:bg-blue-950/20 border-blue-100 dark:border-blue-900/50">
                        <h4 className="font-medium text-blue-800 dark:text-blue-300 mb-2 flex items-center gap-2">
                            <ShieldCheck className="h-4 w-4" />
                            生产建议
                        </h4>
                        <ul className="text-sm text-muted-foreground space-y-2 list-disc list-inside">
                            <li>建议在批量生产前先进行一致性检查</li>
                            <li>导出合集前请确保所有剧集视频已生成</li>
                            <li>批量生产过程可能较长，可以随时离开页面</li>
                        </ul>
                    </div>
                </div>
            </div>
        </div>
    );
}
