"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
    AlertTriangle,
    BookOpen,
    CheckCircle2,
    Clapperboard,
    Clock,
    Film,
    LayoutDashboard,
    Loader2,
    MapPin,
    RefreshCw,
    ScanSearch,
    ShieldCheck,
    Users,
} from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { BatchProductionConsole } from "../../planning/BatchProductionConsole";
import { ConsistencyReportPanel } from "../../planning/ConsistencyReportPanel";

interface SeriesDashboardProps {
    seriesId: string;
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

    const consoleEpisodes = useMemo(
        () =>
            episodes.map((ep) => ({
                id: ep.id,
                name: ep.name,
                story: ep.story,
                panelCount: ep._count?.panels || 0,
            })),
        [episodes]
    );

    const totalEpisodes = episodes.length;
    const episodesWithStory = episodes.filter((ep) => Boolean(ep.story?.trim())).length;
    const episodesWithPanels = episodes.filter((ep) => (ep._count?.panels || 0) > 0).length;
    const episodesWithVideo = episodes.filter((ep) => ep.fullMovieUrl).length;
    const episodesMissingStory = totalEpisodes - episodesWithStory;
    const episodesPendingPanels = totalEpisodes - episodesWithPanels;
    const episodesPendingVideo = totalEpisodes - episodesWithVideo;
    const panelCoverage = totalEpisodes > 0 ? Math.round((episodesWithPanels / totalEpisodes) * 100) : 0;
    const videoCoverage = totalEpisodes > 0 ? Math.round((episodesWithVideo / totalEpisodes) * 100) : 0;
    const pipelineReady = totalEpisodes > 0 && episodesWithStory > 0;

    const stalledEpisodes = useMemo(() => {
        return episodes
            .filter((ep) => !ep.fullMovieUrl)
            .sort((a, b) => (a.episodeNumber || Number.MAX_SAFE_INTEGER) - (b.episodeNumber || Number.MAX_SAFE_INTEGER))
            .slice(0, 6);
    }, [episodes]);

    if (isLoading) {
        return (
            <div className="flex h-96 items-center justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
        );
    }

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            <Card className="overflow-hidden border-border/70 bg-gradient-to-r from-slate-50 via-background to-cyan-50/70">
                <CardHeader className="pb-4">
                    <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
                        <div className="space-y-2">
                            <div className="flex items-center gap-2">
                                <LayoutDashboard className="h-5 w-5 text-primary" />
                                <CardTitle className="text-2xl">系列工作台</CardTitle>
                            </div>
                            <p className="text-sm text-muted-foreground">面向桌面生产场景的执行中枢：查看状态、批量投产、追踪质量问题</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                            <Badge variant={pipelineReady ? "success" : "warning"}>
                                {pipelineReady ? "流程可执行" : "待补充生产素材"}
                            </Badge>
                            <Badge variant={videoCoverage >= 80 ? "success" : "outline"}>成片覆盖率 {videoCoverage}%</Badge>
                            <Button type="button" variant="outline" onClick={fetchEpisodes} disabled={isLoading} className="gap-2">
                                <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
                                刷新数据
                            </Button>
                        </div>
                    </div>
                </CardHeader>
                <CardContent className="pt-0">
                    <div className="grid grid-cols-2 gap-4 xl:grid-cols-6">
                        <div className="rounded-xl border bg-card px-4 py-3">
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <BookOpen className="h-4 w-4 text-primary" />
                                剧集总数
                            </div>
                            <div className="mt-2 text-2xl font-semibold">{totalEpisodes}</div>
                        </div>
                        <div className="rounded-xl border bg-card px-4 py-3">
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <Users className="h-4 w-4 text-blue-500" />
                                系列角色
                            </div>
                            <div className="mt-2 text-2xl font-semibold">{characterCount}</div>
                        </div>
                        <div className="rounded-xl border bg-card px-4 py-3">
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <MapPin className="h-4 w-4 text-emerald-500" />
                                系列地点
                            </div>
                            <div className="mt-2 text-2xl font-semibold">{locationCount}</div>
                        </div>
                        <div className="rounded-xl border bg-card px-4 py-3">
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <ScanSearch className="h-4 w-4 text-amber-500" />
                                待生成分镜
                            </div>
                            <div className="mt-2 text-2xl font-semibold">{episodesPendingPanels}</div>
                        </div>
                        <div className="rounded-xl border bg-card px-4 py-3">
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <Film className="h-4 w-4 text-indigo-500" />
                                待生成视频
                            </div>
                            <div className="mt-2 text-2xl font-semibold">{episodesPendingVideo}</div>
                        </div>
                        <div className="rounded-xl border bg-card px-4 py-3">
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <Clapperboard className="h-4 w-4 text-cyan-600" />
                                已成片
                            </div>
                            <div className="mt-2 text-2xl font-semibold">
                                {episodesWithVideo}
                                <span className="ml-1 text-sm font-normal text-muted-foreground">/ {totalEpisodes}</span>
                            </div>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {episodes.length === 0 ? (
                <Card className="border-dashed">
                    <CardContent className="flex h-72 flex-col items-center justify-center text-center">
                        <div className="mb-4 rounded-full bg-muted p-3">
                            <Clapperboard className="h-6 w-6 text-muted-foreground" />
                        </div>
                        <h3 className="text-base font-semibold">尚无剧集可生产</h3>
                        <p className="mt-2 max-w-md text-sm text-muted-foreground">
                            请先在「分集策划」建立剧集并补充剧情内容，再回到工作台执行批量生产。
                        </p>
                    </CardContent>
                </Card>
            ) : (
                <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                    <div className="space-y-6 xl:col-span-8">
                        <Card>
                            <CardHeader className="pb-3">
                                <CardTitle className="flex items-center gap-2 text-lg">
                                    <LayoutDashboard className="h-5 w-5 text-primary" />
                                    执行漏斗
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="pt-0">
                                <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                                    <div className="rounded-xl border bg-amber-50/60 p-4">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-medium text-muted-foreground">剧情准备</span>
                                            <Clock className="h-4 w-4 text-amber-600" />
                                        </div>
                                        <div className="mt-2 text-2xl font-semibold">
                                            {episodesWithStory}
                                            <span className="ml-1 text-sm font-normal text-muted-foreground">/ {totalEpisodes}</span>
                                        </div>
                                        <p className="mt-2 text-xs text-muted-foreground">缺少剧情内容: {episodesMissingStory} 集</p>
                                    </div>
                                    <div className="rounded-xl border bg-emerald-50/60 p-4">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-medium text-muted-foreground">分镜覆盖</span>
                                            <ScanSearch className="h-4 w-4 text-emerald-600" />
                                        </div>
                                        <div className="mt-2 text-2xl font-semibold">
                                            {episodesWithPanels}
                                            <span className="ml-1 text-sm font-normal text-muted-foreground">/ {totalEpisodes}</span>
                                        </div>
                                        <p className="mt-2 text-xs text-muted-foreground">覆盖率 {panelCoverage}%</p>
                                    </div>
                                    <div className="rounded-xl border bg-blue-50/60 p-4">
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-medium text-muted-foreground">视频成片</span>
                                            <Film className="h-4 w-4 text-blue-600" />
                                        </div>
                                        <div className="mt-2 text-2xl font-semibold">
                                            {episodesWithVideo}
                                            <span className="ml-1 text-sm font-normal text-muted-foreground">/ {totalEpisodes}</span>
                                        </div>
                                        <p className="mt-2 text-xs text-muted-foreground">覆盖率 {videoCoverage}%</p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        <section id="batch-production">
                            <BatchProductionConsole
                                seriesId={seriesId}
                                episodes={consoleEpisodes}
                                onComplete={handleProductionComplete}
                            />
                        </section>
                    </div>

                    <div className="space-y-6 xl:col-span-4">
                        <Card>
                            <CardHeader className="pb-3">
                                <CardTitle className="flex items-center gap-2 text-lg">
                                    <ShieldCheck className="h-5 w-5 text-emerald-600" />
                                    生产就绪检查
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-3 pt-0">
                                <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                                    <span className="text-sm">至少存在一个剧集</span>
                                    {totalEpisodes > 0 ? <CheckCircle2 className="h-4 w-4 text-green-600" /> : <AlertTriangle className="h-4 w-4 text-amber-600" />}
                                </div>
                                <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                                    <span className="text-sm">剧情素材已准备</span>
                                    {episodesWithStory > 0 ? <CheckCircle2 className="h-4 w-4 text-green-600" /> : <AlertTriangle className="h-4 w-4 text-amber-600" />}
                                </div>
                                <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                                    <span className="text-sm">可继续生成分镜</span>
                                    {episodesPendingPanels > 0 ? <AlertTriangle className="h-4 w-4 text-amber-600" /> : <CheckCircle2 className="h-4 w-4 text-green-600" />}
                                </div>
                                <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                                    <span className="text-sm">可继续生成视频</span>
                                    {episodesPendingVideo > 0 ? <AlertTriangle className="h-4 w-4 text-amber-600" /> : <CheckCircle2 className="h-4 w-4 text-green-600" />}
                                </div>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader className="pb-3">
                                <CardTitle className="text-lg">待处理剧集</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-2 pt-0">
                                {stalledEpisodes.length === 0 ? (
                                    <div className="rounded-lg border bg-green-50/60 px-3 py-3 text-sm text-green-700">
                                        全部剧集已成片，可转入后续发布流程。
                                    </div>
                                ) : (
                                    stalledEpisodes.map((episode) => (
                                        <div key={episode.id} className="rounded-lg border px-3 py-2">
                                            <div className="line-clamp-1 text-sm font-medium">{episode.name}</div>
                                            <div className="mt-1 flex items-center gap-2">
                                                <Badge variant={episode._count?.panels ? "warning" : "error"} className="text-[10px]">
                                                    {episode._count?.panels ? "待生成视频" : "待生成分镜"}
                                                </Badge>
                                            </div>
                                        </div>
                                    ))
                                )}
                            </CardContent>
                        </Card>

                        <section id="quality">
                            <ConsistencyReportPanel seriesId={seriesId} />
                        </section>
                    </div>
                </div>
            )}
        </div>
    );
}
