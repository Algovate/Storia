"use client";

import React from 'react';
import { AlertTriangle, Calendar, CheckCircle2, Clock, Eye, ExternalLink, Film } from "lucide-react";
import { Button } from '@/components/ui/Button';
import { EpisodeBrief } from '@/types/planning';
import { cn } from '@/lib/infra/utils';
import { Badge } from '@/components/ui/Badge';

interface Episode {
    id: string;
    title: string;
    seriesId: string;
    status: string;
    createdAt: string;
}

interface EpisodeListPanelProps {
    episodes?: Episode[];
    briefs?: EpisodeBrief[];
    onViewEpisode?: (episodeId: string) => void;
    onBackToPlanning?: () => void;
}

export function EpisodeListPanel({
    episodes = [],
    briefs = [],
    onViewEpisode,
    onBackToPlanning,
}: EpisodeListPanelProps) {
    // Determine status breakdown
    const completedCount = episodes.filter(e => e.status === 'completed' || e.status === 'DONE').length;
    const inProgressCount = episodes.filter(e => e.status !== 'completed' && e.status !== 'DONE' && e.status !== 'INIT').length;
    const failedCount = episodes.filter(e => e.status === "FAILED").length;
    const pendingBriefsCount = briefs.length - episodes.length;

    if (episodes.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center p-16 border-2 border-dashed rounded-lg bg-muted/10">
                <Film className="w-16 h-16 text-muted-foreground/30 mb-4" />
                <h3 className="text-lg font-medium mb-2">暂无剧集</h3>
                <p className="text-muted-foreground mb-6">
                    请先在“分集策划”中创建剧集，或手动添加新剧集。
                </p>
                <Button onClick={onBackToPlanning}>
                    前往分集策划
                </Button>
            </div>
        );
    }

    return (
        <div className="space-y-6 p-6">
            {/* Summary Header */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <SummaryCard
                    label="总剧集"
                    count={episodes.length}
                    icon={Film}
                    className="bg-blue-50/50 border-blue-100"
                />
                <SummaryCard
                    label="制作中"
                    count={inProgressCount}
                    icon={Clock}
                    className="bg-yellow-50/50 border-yellow-100 text-yellow-700"
                />
                <SummaryCard
                    label="已完成"
                    count={completedCount}
                    icon={CheckCircle2}
                    className="bg-green-50/50 border-green-100 text-green-700"
                />
                <SummaryCard
                    label="失败/阻塞"
                    count={failedCount}
                    icon={AlertTriangle}
                    className="bg-red-50/50 border-red-100 text-red-700"
                />
            </div>

            <div className="rounded-lg border bg-muted/10 p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-muted-foreground">
                        待制作分集：<span className="font-medium text-foreground">{pendingBriefsCount}</span>
                        {" "}（来源：分集策划中已规划但尚未创建剧集的条目）
                    </span>
                    {pendingBriefsCount > 0 && (
                        <Button type="button" variant="outline" size="sm" onClick={onBackToPlanning}>
                            返回分集策划补齐
                        </Button>
                    )}
                </div>
            </div>

            {/* List Header */}
            <div className="flex items-center justify-between">
                <h3 className="font-semibold text-lg">剧集列表</h3>
                {/* <Button variant="outline" size="sm">
                    <Plus className="w-4 h-4 mr-2" />
                    新建剧集
                </Button> */}
            </div>

            {/* Episodes List */}
            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
                {episodes.map((episode) => (
                    <div
                        key={episode.id}
                        className="group flex flex-col justify-between gap-4 rounded-xl border bg-card p-5 transition-all hover:border-primary/50 hover:shadow-md"
                    >
                        <div className="flex items-start gap-4">
                            <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center text-primary shrink-0">
                                <Film className="w-6 h-6" />
                            </div>
                            <div className="min-w-0 space-y-1">
                                <h4 className="flex flex-wrap items-center gap-2 text-lg font-semibold leading-7 text-foreground">
                                    <span className="break-words">{episode.title}</span>
                                    <StatusBadge status={episode.status} />
                                </h4>
                                <div className="flex flex-col gap-1 text-[13px] leading-6 text-muted-foreground">
                                    <span className="flex items-center gap-1">
                                        <Calendar className="w-3.5 h-3.5" />
                                        {new Date(episode.createdAt).toLocaleDateString('zh-CN')}
                                    </span>
                                    <span className="font-mono opacity-70">编号：{episode.id.slice(0, 8)}</span>
                                </div>
                            </div>
                        </div>

                        <div className="flex items-center gap-2 pt-2 border-t mt-2">
                            <Button type="button" size="sm" variant="default" className="flex-1" onClick={() => onViewEpisode?.(episode.id)}>
                                <Eye className="w-4 h-4 mr-2" />
                                打开工作台
                            </Button>
                            <Button type="button" size="icon" variant="ghost" onClick={() => window.open(`/episodes/${episode.id}`, '_blank')}>
                                <ExternalLink className="w-4 h-4" />
                            </Button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}

function SummaryCard({ label, count, icon: Icon, className }: { label: string, count: number, icon: any, className?: string }) {
    return (
        <div className={cn("border rounded-lg p-4 flex items-center justify-between", className)}>
            <div>
                <div className="text-2xl font-bold">{count}</div>
                <div className="text-[13px] leading-6 font-medium opacity-80">{label}</div>
            </div>
            <div className="h-8 w-8 rounded-full bg-white/50 flex items-center justify-center">
                <Icon className="w-4 h-4 opacity-70" />
            </div>
        </div>
    );
}

function StatusBadge({ status }: { status: string }) {
    if (status === 'completed' || status === 'DONE') {
        return <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 text-[13px] leading-6">已完成</Badge>;
    }
    if (status === 'in_progress' || status === 'GENERATING' || status === 'VERIFYING') {
        return <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200 text-[13px] leading-6">制作中</Badge>;
    }
    if (status === 'draft' || status === 'INIT' || status === 'STORY_READY') {
        return <Badge variant="outline" className="text-muted-foreground text-[13px] leading-6">草稿</Badge>;
    }
    if (status === "FAILED") {
        return <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200 text-[13px] leading-6">失败</Badge>;
    }
    return <Badge variant="outline" className="text-[13px] leading-6">{status}</Badge>;
}
