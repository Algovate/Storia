"use client";

import React, { useState } from 'react';
import { FileText, Play, Edit, Trash2, Plus, CheckCircle, ChevronDown, ChevronRight, Filter } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EpisodeBrief } from '@/types/planning';
import { StoryArc } from '@/lib/ai/story/types';
import { cn } from '@/lib/infra/utils';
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
    onBulkCreate?: (briefIds: string[]) => void;
}

export function EpisodePlanningPanel({
    seriesId,
    arcs = [],
    briefs = [],
    onPlanEpisodes,
    onEditBrief,
    onDeleteBrief,
    onCreateEpisode,
    onBulkCreate,
}: EpisodePlanningPanelProps) {
    const [selectedArcFilter, setSelectedArcFilter] = useState<string | 'all'>('all');

    // Filter briefs based on selected Arc
    const filteredBriefs = selectedArcFilter === 'all'
        ? briefs
        : briefs.filter(b => b.arcId === selectedArcFilter);

    // Group briefs by Arc for display if 'all' is selected
    const groupedBriefs = selectedArcFilter === 'all'
        ? arcs.map(arc => ({
            arc,
            briefs: briefs.filter(b => b.arcId === arc.id)
        })).filter(group => group.briefs.length > 0 || true) // Keep empty arcs visible to allow planning
        : [{
            arc: arcs.find(a => a.id === selectedArcFilter),
            briefs: filteredBriefs
        }].filter(g => !!g.arc);

    if (arcs.length === 0) {
        return (
            <div className="text-center py-12 border-2 border-dashed rounded-lg">
                <p className="text-muted-foreground mb-4">暂无剧情篇章 (Arcs)</p>
                <p className="text-sm text-muted-foreground">请先在“剧本大纲”标签页规划剧情篇章。</p>
            </div>
        );
    }

    return (
        <div className="space-y-6 p-6">
            {/* Toolbar */}
            <div className="flex justify-between items-center pb-4 border-b">
                <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                        <Filter className="w-4 h-4 text-muted-foreground" />
                        <span className="text-sm font-medium">筛选篇章:</span>
                    </div>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="outline" size="sm" className="min-w-[150px] justify-between">
                                {selectedArcFilter === 'all' ? '全部篇章' : arcs.find(a => a.id === selectedArcFilter)?.name || '未知篇章'}
                                <ChevronDown className="w-4 h-4 opacity-50" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="w-[200px]">
                            <DropdownMenuItem onClick={() => setSelectedArcFilter('all')}>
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

                <Button variant="outline" size="sm">
                    <Plus className="w-4 h-4 mr-2" />
                    手动添加分集
                </Button>
            </div>

            {/* Content Area */}
            <div className="space-y-8">
                {groupedBriefs.map(({ arc, briefs: arcBriefs }) => {
                    if (!arc) return null;

                    const createdCount = arcBriefs.filter(b => b.episodeId).length;
                    const pendingBriefs = arcBriefs.filter(b => !b.episodeId);

                    return (
                        <div key={arc.id} className="space-y-4">
                            {/* Arc Header Section */}
                            <div className="flex items-center justify-between bg-muted/20 p-4 rounded-lg border">
                                <div>
                                    <h3 className="text-lg font-semibold flex items-center gap-2">
                                        {arc.name}
                                        <span className="text-xs font-normal text-muted-foreground bg-muted px-2 py-0.5 rounded">
                                            {arcBriefs.length} 分集
                                        </span>
                                    </h3>
                                    <p className="text-sm text-muted-foreground line-clamp-1 mt-1">{arc.description}</p>
                                </div>
                                <div className="flex items-center gap-2">
                                    {arcBriefs.length === 0 ? (
                                        <Button size="sm" onClick={() => onPlanEpisodes?.(arc.id)}>
                                            <Play className="w-4 h-4 mr-2" />
                                            AI 规划分集
                                        </Button>
                                    ) : (
                                        <>
                                            {pendingBriefs.length > 0 && (
                                                <Button size="sm" onClick={() => onBulkCreate?.(pendingBriefs.map(b => b.id))}>
                                                    <CheckCircle className="w-4 h-4 mr-2" />
                                                    批量创建 ({pendingBriefs.length})
                                                </Button>
                                            )}
                                            <Button size="sm" variant="ghost" onClick={() => onPlanEpisodes?.(arc.id)}>
                                                重新规划
                                            </Button>
                                        </>
                                    )}
                                </div>
                            </div>

                            {/* Briefs Grid/List */}
                            {arcBriefs.length > 0 ? (
                                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-6">
                                    {arcBriefs.map((brief) => (
                                        <BriefCard
                                            key={brief.id}
                                            brief={brief}
                                            onEdit={onEditBrief}
                                            onDelete={onDeleteBrief}
                                            onCreateEpisode={onCreateEpisode}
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
    onCreateEpisode
}: {
    brief: EpisodeBrief;
    onEdit?: (brief: EpisodeBrief) => void;
    onDelete?: (id: string) => void;
    onCreateEpisode?: (brief: EpisodeBrief) => void;
}) {
    const isCreated = !!brief.episodeId;

    return (
        <div className={cn(
            "group relative border rounded-lg p-4 transition-all hover:shadow-sm bg-card",
            isCreated ? "border-green-200 bg-green-50/10" : "border-border"
        )}>
            <div className="flex justify-between items-start mb-3">
                <div>
                    <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                            Episode {brief.episodeNumber}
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
                    <h4 className="font-semibold text-base line-clamp-1">{brief.title || '未命名分集'}</h4>
                </div>

                {/* Actions Menu */}
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    {!isCreated && (
                        <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => onCreateEpisode?.(brief)} title="创建剧集">
                            <Play className="w-3.5 h-3.5" />
                        </Button>
                    )}
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => onEdit?.(brief)} title="编辑">
                        <Edit className="w-3.5 h-3.5" />
                    </Button>
                    {!isCreated && (
                        <Button size="icon" variant="ghost" className="h-7 w-7 hover:text-destructive" onClick={() => onDelete?.(brief.id)} title="删除">
                            <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                    )}
                </div>
            </div>

            <p className="text-sm text-muted-foreground line-clamp-3 mb-3 min-h-[3em]">
                {brief.synopsis || '暂无剧情概要'}
            </p>

            {brief.goal && (
                <div className="text-xs bg-muted/50 rounded px-2 py-1.5 mb-2 line-clamp-1">
                    <span className="font-medium">目标:</span> {brief.goal}
                </div>
            )}

            {brief.cliffhanger && (
                <div className="text-xs bg-orange-50/50 text-orange-800 rounded px-2 py-1.5 line-clamp-1">
                    <span className="font-medium">悬念:</span> {brief.cliffhanger}
                </div>
            )}
        </div>
    );
}
