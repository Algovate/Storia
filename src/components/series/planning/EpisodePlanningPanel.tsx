"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle, ChevronDown, Edit, Eye, Filter, Loader2, Play, Plus, Trash2, Wand2 } from "lucide-react";
import { Button } from '@/components/ui/Button';
import { EpisodeBrief } from '@/types/planning';
import { StoryArc } from '@/lib/ai/story/types';
import { cn } from '@/lib/infra/utils';
import { hasLinkedEpisode } from "@/lib/utils/episodeBriefLink";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';

interface EpisodePlanningPanelProps {
    seriesId: string;
    arcs?: StoryArc[];
    briefs?: EpisodeBrief[];
    onPlanEpisodes?: (arcId: string) => void;
    onEditBrief?: (brief: EpisodeBrief) => void;
    onDeleteBrief?: (briefId: string) => void;
    onCreateEpisode?: (brief: EpisodeBrief) => void;
    onExpandToStory?: (brief: EpisodeBrief) => void;
    onBulkCreate?: (briefIds: string[]) => void;
    onAddBrief?: () => void;
    isPlanningEpisodes?: boolean;
    onGoToProduction?: () => void;
    canGoToProduction?: boolean;
    goToProductionBlockedReason?: string;
}

export function EpisodePlanningPanel({
    seriesId,
    arcs = [],
    briefs = [],
    onPlanEpisodes,
    onEditBrief,
    onDeleteBrief,
    onCreateEpisode,
    onExpandToStory,
    onBulkCreate,
    onAddBrief,
    isPlanningEpisodes = false,
    onGoToProduction,
    canGoToProduction = false,
    goToProductionBlockedReason,
}: EpisodePlanningPanelProps) {
    const [selectedArcFilter, setSelectedArcFilter] = useState<string | "all">("all");
    const [expandedSynopsisIds, setExpandedSynopsisIds] = useState<Record<string, boolean>>({});

    const toggleSynopsis = (briefId: string) => {
        setExpandedSynopsisIds((prev) => ({ ...prev, [briefId]: !prev[briefId] }));
    };

    // Filter briefs based on selected Arc
    const filteredBriefs = selectedArcFilter === "all"
        ? briefs
        : briefs.filter((b) => b.arcId === selectedArcFilter);

    // Group briefs by Arc for display if 'all' is selected
    const groupedBriefs = selectedArcFilter === "all"
        ? arcs.map((arc) => ({
            arc,
            briefs: briefs.filter((b) => b.arcId === arc.id)
        })).filter((group) => group.briefs.length > 0 || true)
        : [{
            arc: arcs.find((a) => a.id === selectedArcFilter),
            briefs: filteredBriefs
        }].filter((g) => !!g.arc);

    const createdCount = useMemo(() => briefs.filter((brief) => hasLinkedEpisode(brief)).length, [briefs]);
    const pendingCount = Math.max(briefs.length - createdCount, 0);

    if (arcs.length === 0) {
        return (
            <div className="text-center py-12 border-2 border-dashed rounded-lg">
                <p className="text-muted-foreground mb-4">暂无剧情篇章</p>
                <p className="text-sm text-muted-foreground">请先在“剧本大纲”标签页规划剧情篇章。</p>
            </div>
        );
    }

    return (
        <div className="space-y-5 p-4 lg:p-6">
            {/* Toolbar */}
            <div className="flex flex-col gap-3 rounded-xl border bg-muted/10 p-3 md:flex-row md:items-center md:justify-between">
                <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                        <Filter className="w-4 h-4" />
                        <span>筛选篇章</span>
                    </div>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button type="button" variant="outline" size="sm" className="min-w-[180px] justify-between">
                                {selectedArcFilter === "all" ? "全部篇章" : arcs.find((a) => a.id === selectedArcFilter)?.name || "未知篇章"}
                                <ChevronDown className="w-4 h-4 opacity-50" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="w-[200px]">
                            <DropdownMenuItem onClick={() => setSelectedArcFilter("all")}>
                                全部篇章
                            </DropdownMenuItem>
                            {arcs.map(arc => (
                                <DropdownMenuItem key={arc.id} onClick={() => setSelectedArcFilter(arc.id)}>
                                    {arc.name}
                                </DropdownMenuItem>
                            ))}
                        </DropdownMenuContent>
                    </DropdownMenu>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Button type="button" variant="outline" size="sm" className="w-full md:w-auto" onClick={onAddBrief}>
                        <Plus className="w-4 h-4 mr-2" />
                        手动添加分集
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        onClick={onGoToProduction}
                        disabled={!canGoToProduction || isPlanningEpisodes}
                        title={goToProductionBlockedReason}
                    >
                        <Eye className="w-4 h-4 mr-2" />
                        进入剧集制作
                    </Button>
                </div>
            </div>

            <div className="grid gap-3 rounded-xl border bg-card p-4 lg:grid-cols-3">
                <div className="rounded-lg border bg-muted/20 px-3 py-2">
                    <div className="text-xs text-muted-foreground">分集总数</div>
                    <div className="text-lg font-semibold">{briefs.length}</div>
                </div>
                <div className="rounded-lg border bg-muted/20 px-3 py-2">
                    <div className="text-xs text-muted-foreground">已创建剧集</div>
                    <div className="text-lg font-semibold">{createdCount}</div>
                </div>
                <div className="rounded-lg border bg-muted/20 px-3 py-2">
                    <div className="text-xs text-muted-foreground">待创建剧集</div>
                    <div className="text-lg font-semibold">{pendingCount}</div>
                </div>
            </div>

            {!canGoToProduction && goToProductionBlockedReason && (
                <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-700">
                    <div className="flex items-center gap-2">
                        <AlertTriangle className="h-4 w-4" />
                        <span>进入“剧集制作”前，请先完成：{goToProductionBlockedReason}</span>
                    </div>
                </div>
            )}

            {/* Content Area */}
            <div className="space-y-8">
                {groupedBriefs.map(({ arc, briefs: arcBriefs }) => {
                    if (!arc) return null;

                    const createdCount = arcBriefs.filter((brief) => hasLinkedEpisode(brief)).length;
                    const pendingBriefs = arcBriefs.filter((brief) => !hasLinkedEpisode(brief));

                    return (
                        <div key={arc.id} className="space-y-3">
                            {/* Arc Header Section */}
                            <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 lg:flex-row lg:items-center lg:justify-between">
                                <div className="min-w-0">
                                    <h3 className="flex flex-wrap items-center gap-2 text-lg font-semibold">
                                        {arc.name}
                                        <span className="text-xs font-normal text-muted-foreground bg-muted px-2 py-0.5 rounded">
                                            {arcBriefs.length} 分集
                                        </span>
                                    </h3>
                                    <p className="mt-1 text-sm text-muted-foreground line-clamp-1">{arc.description}</p>
                                    {arcBriefs.length > 0 && (
                                        <p className="mt-1 text-xs text-muted-foreground">
                                            已创建 {createdCount} · 待创建 {pendingBriefs.length}
                                        </p>
                                    )}
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                    {arcBriefs.length === 0 ? (
                                        <Button
                                            type="button"
                                            size="sm"
                                            disabled={isPlanningEpisodes}
                                            onClick={() => onPlanEpisodes?.(arc.id)}
                                        >
                                            {isPlanningEpisodes ? (
                                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                            ) : (
                                                <Play className="w-4 h-4 mr-2" />
                                            )}
                                            {isPlanningEpisodes ? "AI 规划中..." : "AI 规划分集"}
                                        </Button>
                                    ) : (
                                        <>
                                            {pendingBriefs.length > 0 && (
                                                <Button type="button" size="sm" onClick={() => onBulkCreate?.(pendingBriefs.map(b => b.id))}>
                                                    <CheckCircle className="w-4 h-4 mr-2" />
                                                    批量创建 ({pendingBriefs.length})
                                                </Button>
                                            )}
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="ghost"
                                                disabled={isPlanningEpisodes}
                                                onClick={() => onPlanEpisodes?.(arc.id)}
                                            >
                                                {isPlanningEpisodes ? (
                                                    <>
                                                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                                        规划中...
                                                    </>
                                                ) : (
                                                    "重新规划"
                                                )}
                                            </Button>
                                        </>
                                    )}
                                </div>
                            </div>

                            {/* Briefs Grid/List */}
                            {arcBriefs.length > 0 ? (
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 min-[1800px]:grid-cols-5">
                                    {arcBriefs.map((brief) => (
                                        <BriefCard
                                            key={brief.id}
                                            brief={brief}
                                            onEdit={onEditBrief}
                                            onDelete={onDeleteBrief}
                                            onCreateEpisode={onCreateEpisode}
                                            onExpandToStory={onExpandToStory}
                                            synopsisExpanded={!!expandedSynopsisIds[brief.id]}
                                            onToggleSynopsis={() => toggleSynopsis(brief.id)}
                                        />
                                    ))}
                                </div>
                            ) : (
                                <div className="text-center py-8 bg-muted/10 rounded-lg border border-dashed">
                                    <p className="text-sm text-muted-foreground">此篇章暂无分集规划</p>
                                </div>
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}

function BriefCard({
    brief,
    onEdit,
    onDelete,
    onCreateEpisode,
    onExpandToStory,
    synopsisExpanded,
    onToggleSynopsis,
}: {
    brief: EpisodeBrief;
    onEdit?: (brief: EpisodeBrief) => void;
    onDelete?: (id: string) => void;
    onCreateEpisode?: (brief: EpisodeBrief) => void;
    onExpandToStory?: (brief: EpisodeBrief) => void;
    synopsisExpanded: boolean;
    onToggleSynopsis: () => void;
}) {
    const isCreated = hasLinkedEpisode(brief);

    return (
        <div className={cn(
            "group relative rounded-xl border bg-card p-4 transition-all hover:-translate-y-0.5 hover:shadow-sm",
            isCreated ? "border-green-200 bg-green-50/10" : "border-border"
        )}>
            <div className="mb-3 flex items-start justify-between">
                <div>
                    <div className="mb-1 flex items-center gap-2">
                        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                            第 {brief.episodeNumber} 集
                        </span>
                        {isCreated ? (
                            <span className="text-[10px] bg-green-100 text-green-700 px-1.5 py-0.5 rounded font-medium">
                                已创建
                            </span>
                        ) : (
                            <span className="text-[10px] bg-blue-100 text-blue-700 px-1.5 py-0.5 rounded font-medium">
                                规划中
                            </span>
                        )}
                    </div>
                    <h4 className="font-semibold text-base leading-7 line-clamp-none whitespace-normal break-words">
                        {brief.title || '未命名分集'}
                    </h4>
                </div>

                {/* Actions Menu */}
                <div className="flex gap-1 opacity-100">
                    {!isCreated && (
                        <Button type="button" size="icon" variant="ghost" className="h-7 w-7" onClick={() => onCreateEpisode?.(brief)} title="创建剧集">
                            <Play className="w-3.5 h-3.5" />
                        </Button>
                    )}
                    {onExpandToStory && (
                        <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            onClick={() => onExpandToStory(brief)}
                            title={isCreated ? "AI 重新展开" : "AI 展开剧本"}
                        >
                            <Wand2 className="w-3.5 h-3.5" />
                        </Button>
                    )}
                    <Button type="button" size="icon" variant="ghost" className="h-7 w-7" onClick={() => onEdit?.(brief)} title="编辑">
                        <Edit className="w-3.5 h-3.5" />
                    </Button>
                    {!isCreated && (
                        <Button type="button" size="icon" variant="ghost" className="h-7 w-7 hover:text-destructive" onClick={() => onDelete?.(brief.id)} title="删除">
                            <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                    )}
                </div>
            </div>

            <div className="space-y-2 rounded-lg border bg-muted/20 p-3">
                <div className="grid grid-cols-2 gap-2 text-[13px] leading-6">
                    <div className="rounded bg-background px-2 py-1">
                        <span className="text-muted-foreground">状态：</span>
                        <span>{isCreated ? "可制作" : "待创建剧集"}</span>
                    </div>
                    <div className="rounded bg-background px-2 py-1">
                        <span className="text-muted-foreground">集目标：</span>
                        <span>{brief.goal ? "已填写" : "待补充"}</span>
                    </div>
                    <div className="rounded bg-background px-2 py-1">
                        <span className="text-muted-foreground">核心冲突：</span>
                        <span>{brief.hook ? "已填写" : "待补充"}</span>
                    </div>
                    <div className="rounded bg-background px-2 py-1">
                        <span className="text-muted-foreground">悬念钩子：</span>
                        <span>{brief.cliffhanger ? "已填写" : "待补充"}</span>
                    </div>
                </div>
            </div>

            <div className="mb-3">
                <p className={cn(
                    "text-sm leading-7 text-muted-foreground whitespace-normal break-words",
                    !synopsisExpanded && "line-clamp-3"
                )}>
                    {brief.synopsis || "暂无剧情概要"}
                </p>
                {(brief.synopsis?.length || 0) > 120 && (
                    <Button type="button" variant="link" size="sm" className="h-auto px-0 py-1" onClick={onToggleSynopsis}>
                        {synopsisExpanded ? "收起详情" : "展开详情"}
                    </Button>
                )}
            </div>

            <div className="space-y-2">
                {brief.goal && (
                    <div className="rounded bg-muted/50 px-2 py-2 text-[13px] leading-7 line-clamp-none whitespace-normal break-words">
                        <span className="font-medium">目标:</span> {brief.goal}
                    </div>
                )}

                {brief.cliffhanger && (
                    <div className="rounded bg-orange-50/50 px-2 py-2 text-[13px] leading-7 text-orange-800 line-clamp-none whitespace-normal break-words">
                        <span className="font-medium">悬念:</span> {brief.cliffhanger}
                    </div>
                )}
            </div>
        </div>
    );
}
