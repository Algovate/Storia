"use client";

import { useState, useEffect, useCallback } from "react";
import { Loader2, Clapperboard, ShieldCheck, RefreshCw, Film, BookOpen, Users, MapPin, LayoutDashboard } from "lucide-react";
import { Button } from "@/components/ui";
import { BatchProductionConsole } from "../../planning/BatchProductionConsole";
import { ConsistencyReportPanel } from "../../planning/ConsistencyReportPanel";
import { CollectionExportPanel } from "../../planning/CollectionExportPanel";
import { BatchSeriesLinkPanel } from "../../planning/BatchSeriesLinkPanel";

interface SeriesDashboardProps {
    seriesId: string;
    // Stats props
    characterCount?: number;
    locationCount?: number;
}

interface SeriesEpisode {
    id: string;
    name: string;
    story?: string | null;
    fullMovieUrl?: string | null;
    episodeNumber?: number;
    _count?: { panels: number };
}

export function SeriesDashboard({ seriesId, characterCount = 0, locationCount = 0 }: SeriesDashboardProps) {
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

    // Count stats
    const totalEpisodes = episodes.length;
    const episodesWithPanels = episodes.filter((ep) => (ep._count?.panels || 0) > 0).length;
    const episodesWithVideo = episodes.filter((ep) => ep.fullMovieUrl).length;

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-96">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
        );
    }

    return (
        <div className="space-y-8 animate-in fade-in duration-500">
            {/* Header Stats */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight flex items-center gap-2">
                        <LayoutDashboard className="h-6 w-6 text-primary" />
                        系列工作台
                    </h2>
                    <p className="text-muted-foreground mt-1">
                        核心数据概览与生产控制中心
                    </p>
                </div>
                <Button variant="outline" onClick={fetchEpisodes} disabled={isLoading} className="gap-2">
                    <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
                    刷新数据
                </Button>
            </div>

            {/* Quick Stats Cards - Consolidated from Overview & Dashboard */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                <div className="p-4 rounded-xl border bg-card/50 flex flex-col items-center justify-center text-center relative overflow-hidden">
                    <BookOpen className="h-6 w-6 text-primary mb-2" />
                    <span className="text-2xl font-bold">{totalEpisodes}</span>
                    <span className="text-xs text-muted-foreground mt-1">关联剧集</span>
                </div>
                <div className="p-4 rounded-xl border bg-card/50 flex flex-col items-center justify-center text-center">
                    <Users className="h-6 w-6 text-blue-500 mb-2" />
                    <span className="text-2xl font-bold">{characterCount}</span>
                    <span className="text-xs text-muted-foreground mt-1">系列角色</span>
                </div>
                <div className="p-4 rounded-xl border bg-card/50 flex flex-col items-center justify-center text-center">
                    <MapPin className="h-6 w-6 text-green-500 mb-2" />
                    <span className="text-2xl font-bold">{locationCount}</span>
                    <span className="text-xs text-muted-foreground mt-1">系列地点</span>
                </div>
                <div className="p-4 rounded-xl border bg-card/50 flex flex-col items-center justify-center text-center">
                    <div className="flex items-center gap-1 mb-2">
                        <div className="w-2 h-2 rounded-full bg-green-500"></div>
                        <span className="text-xs font-medium text-muted-foreground">已由分镜</span>
                    </div>
                    <span className="text-2xl font-bold">{episodesWithPanels}</span>
                    <div className="w-full bg-slate-100 h-1.5 rounded-full mt-2 overflow-hidden">
                        <div className="bg-green-500 h-full rounded-full" style={{ width: `${totalEpisodes ? (episodesWithPanels / totalEpisodes) * 100 : 0}%` }}></div>
                    </div>
                </div>
                <div className="p-4 rounded-xl border bg-card/50 flex flex-col items-center justify-center text-center">
                    <div className="flex items-center gap-1 mb-2">
                        <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                        <span className="text-xs font-medium text-muted-foreground">已成片</span>
                    </div>
                    <span className="text-2xl font-bold">{episodesWithVideo}</span>
                    <div className="w-full bg-slate-100 h-1.5 rounded-full mt-2 overflow-hidden">
                        <div className="bg-blue-500 h-full rounded-full" style={{ width: `${totalEpisodes ? (episodesWithVideo / totalEpisodes) * 100 : 0}%` }}></div>
                    </div>
                </div>
            </div>

            {episodes.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-64 text-center border rounded-xl bg-slate-50/50 border-dashed">
                    <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-3">
                        <Clapperboard className="h-6 w-6 text-muted-foreground" />
                    </div>
                    <h3 className="font-medium text-base mb-1">尚无剧集</h3>
                    <p className="text-sm text-muted-foreground max-w-sm">
                        请在「故事引擎」-「大纲规划」中创建分集规划，开始您的创作之旅。
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-1 xl:grid-cols-3 gap-8 items-start">
                    {/* Main Pipeline Column (2/3) */}
                    <div className="xl:col-span-2 space-y-6">
                        <div className="flex items-center gap-2 mb-2">
                            <div className="h-6 w-1 rounded-full bg-primary" />
                            <h3 className="font-semibold text-lg">生产流水线</h3>
                        </div>

                        {/* Batch Series Link */}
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
            )}
        </div>
    );
}
