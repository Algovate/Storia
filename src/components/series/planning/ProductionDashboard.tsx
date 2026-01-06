"use client";

import { useState, useEffect } from "react";
import { Loader2, Clapperboard, ShieldCheck, FolderDown, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui";
import { BatchProductionConsole } from "./BatchProductionConsole";
import { ConsistencyReportPanel } from "./ConsistencyReportPanel";
import { CollectionExportPanel } from "./CollectionExportPanel";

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

    const fetchEpisodes = async () => {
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
    };

    useEffect(() => {
        fetchEpisodes();
    }, [seriesId]);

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
        <div className="space-y-8">
            {/* Header Stats */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-xl font-semibold flex items-center gap-2">
                        <Clapperboard className="h-5 w-5 text-primary" />
                        生产控制台
                    </h2>
                    <p className="text-sm text-muted-foreground mt-1">
                        批量生产、质量检查和内容导出
                    </p>
                </div>
                <Button variant="outline" size="sm" onClick={fetchEpisodes} disabled={isLoading}>
                    <RefreshCw className={`h-4 w-4 mr-2 ${isLoading ? "animate-spin" : ""}`} />
                    刷新
                </Button>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-3 gap-4">
                <div className="p-4 rounded-lg border bg-card">
                    <div className="text-2xl font-bold text-primary">{totalEpisodes}</div>
                    <div className="text-sm text-muted-foreground">总剧集数</div>
                </div>
                <div className="p-4 rounded-lg border bg-card">
                    <div className="text-2xl font-bold text-green-600">{episodesWithPanels}</div>
                    <div className="text-sm text-muted-foreground">已有分镜</div>
                </div>
                <div className="p-4 rounded-lg border bg-card">
                    <div className="text-2xl font-bold text-blue-600">{episodesWithVideo}</div>
                    <div className="text-sm text-muted-foreground">已生成视频</div>
                </div>
            </div>

            {/* Batch Production Console - Full Width */}
            <div className="space-y-4">
                <h3 className="font-medium flex items-center gap-2 text-muted-foreground">
                    <Clapperboard className="h-4 w-4" />
                    批量生产
                </h3>
                <BatchProductionConsole
                    seriesId={seriesId}
                    episodes={consoleEpisodes}
                    onComplete={handleProductionComplete}
                />
            </div>

            {/* Two Column Grid */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
                {/* Consistency Check */}
                <div className="space-y-4">
                    <h3 className="font-medium flex items-center gap-2 text-muted-foreground">
                        <ShieldCheck className="h-4 w-4" />
                        一致性检查
                    </h3>
                    <ConsistencyReportPanel seriesId={seriesId} />
                </div>

                {/* Collection Export */}
                <div className="space-y-4">
                    <h3 className="font-medium flex items-center gap-2 text-muted-foreground">
                        <FolderDown className="h-4 w-4" />
                        集合导出
                    </h3>
                    <CollectionExportPanel seriesId={seriesId} episodes={exportableEpisodes} />
                </div>
            </div>
        </div>
    );
}
