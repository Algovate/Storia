import React from 'react';
import { FileText, Play, Edit, Trash2, Plus, CheckCircle } from 'lucide-react';
import { StatusCard } from '../StatusCard';
import { Button } from '@/components/ui/Button';
import { EpisodeBrief } from '@/types/planning';
import { getLinkedEpisodeId, hasLinkedEpisode } from "@/lib/utils/episodeBriefLink";

interface EpisodePlanningStepProps {
    selectedArcId?: string;
    selectedArcName?: string;
    briefs?: EpisodeBrief[];
    onPlanEpisodes?: (arcId: string) => void;
    onEditBrief?: (brief: EpisodeBrief) => void;
    onDeleteBrief?: (briefId: string) => void;
    onCreateEpisode?: (brief: EpisodeBrief) => void;
    onBulkCreate?: (briefIds: string[]) => void;
    onBackToArcs?: () => void;
}

export function EpisodePlanningStep({
    selectedArcId,
    selectedArcName,
    briefs = [],
    onPlanEpisodes,
    onEditBrief,
    onDeleteBrief,
    onCreateEpisode,
    onBulkCreate,
    onBackToArcs,
}: EpisodePlanningStepProps) {
    // No arc selected
    if (!selectedArcId) {
        return (
            <StatusCard
                title="分集规划"
                icon={FileText}
                status="pending"
                statusText="请选择篇章"
            >
                <div className="text-center py-8">
                    <FileText className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                    <p className="text-gray-600 mb-2">还未选择剧情篇章</p>
                    <p className="text-sm text-gray-500">请先返回第 3 步选择要规划分集的篇章</p>
                </div>
                <div className="mt-4 flex justify-center">
                    <Button onClick={onBackToArcs}>
                        返回选择篇章
                    </Button>
                </div>
            </StatusCard>
        );
    }

    // Arc selected but no briefs yet
    if (briefs.length === 0) {
        return (
            <StatusCard
                title={`篇章：${selectedArcName || selectedArcId}`}
                icon={FileText}
                status="warning"
                statusText="待规划"
                actions={
                    <>
                        <Button onClick={() => onPlanEpisodes?.(selectedArcId)}>
                            <Play className="w-4 h-4 mr-2" />
                            AI 规划分集
                        </Button>
                        <Button variant="outline" onClick={onBackToArcs}>
                            返回选择其他篇章
                        </Button>
                    </>
                }
            >
                <div className="space-y-4">
                    <p className="text-gray-600">
                        还未为此篇章规划分集，AI 将根据章节内容自动生成分集概要。
                    </p>

                    <div>
                        <div className="text-sm font-medium text-gray-700 mb-2">AI 将为你生成:</div>
                        <ul className="space-y-2">
                            <li className="flex items-start gap-2 text-sm text-gray-600">
                                <span className="text-blue-500 mt-1">•</span>
                                <span>每集的标题和详细剧情概要</span>
                            </li>
                            <li className="flex items-start gap-2 text-sm text-gray-600">
                                <span className="text-blue-500 mt-1">•</span>
                                <span>每集的叙事目标和核心冲突</span>
                            </li>
                            <li className="flex items-start gap-2 text-sm text-gray-600">
                                <span className="text-blue-500 mt-1">•</span>
                                <span>开场钩子和结尾悬念</span>
                            </li>
                            <li className="flex items-start gap-2 text-sm text-gray-600">
                                <span className="text-blue-500 mt-1">•</span>
                                <span>自动分配剧集顺序和篇章关联</span>
                            </li>
                        </ul>
                    </div>
                </div>
            </StatusCard>
        );
    }

    // Has briefs
    const createdCount = briefs.filter((brief) => hasLinkedEpisode(brief)).length;
    const pendingCount = briefs.length - createdCount;

    return (
        <div className="space-y-4">
            {/* Arc Header */}
            <StatusCard
                title={`篇章：${selectedArcName || selectedArcId}`}
                icon={FileText}
                status="success"
                statusText={`${briefs.length} 个分集概要`}
                actions={
                    <>
                        {pendingCount > 0 && (
                            <Button onClick={() => onBulkCreate?.(briefs.filter((brief) => !hasLinkedEpisode(brief)).map((brief) => brief.id))}>
                                <CheckCircle className="w-4 h-4 mr-2" />
                                批量创建剧集 ({pendingCount})
                            </Button>
                        )}
                        <Button variant="outline" onClick={() => onPlanEpisodes?.(selectedArcId)}>
                            重新规划
                        </Button>
                        <Button variant="outline" onClick={onBackToArcs}>
                            返回篇章列表
                        </Button>
                    </>
                }
            >
                <div className="flex items-center gap-4 text-sm text-gray-600">
                    <span>📝 {briefs.length} 个分集</span>
                    <span>✅ {createdCount} 已创建</span>
                    <span>⏸️ {pendingCount} 待创建</span>
                </div>
            </StatusCard>

            {/* Brief Cards */}
            <div className="space-y-3">
                {briefs.map((brief) => {
                    const isCreated = hasLinkedEpisode(brief);
                    const linkedEpisodeId = getLinkedEpisodeId(brief);

                    return (
                        <div
                            key={brief.id}
                            className={`
                border-2 rounded-lg p-4 transition-all
                ${isCreated
                                    ? 'bg-green-50 border-green-200'
                                    : 'bg-white border-gray-200 hover:border-blue-300'
                                }
              `}
                        >
                            <div className="flex items-start justify-between mb-3">
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className="text-xs font-medium text-gray-500">
                                            第 {brief.episodeNumber} 集
                                        </span>
                                        {isCreated && (
                                            <span className="px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded">
                                                ✓ 已创建剧集
                                            </span>
                                        )}
                                        {!isCreated && (
                                            <span className="px-2 py-0.5 bg-blue-100 text-blue-700 text-xs rounded">
                                                概要
                                            </span>
                                        )}
                                    </div>
                                    <h4 className="text-lg font-semibold text-gray-900 mb-2">
                                        {brief.title || '未命名分集'}
                                    </h4>
                                    <p className="text-sm text-gray-600 line-clamp-3 mb-3">
                                        {brief.synopsis || '暂无剧情概要'}
                                    </p>
                                </div>
                            </div>

                            {/* Metadata */}
                            <div className="flex flex-wrap gap-2 mb-3 text-xs text-gray-600">
                                {brief.goal && (
                                    <div className="px-2 py-1 bg-gray-100 rounded">
                                        🎯 目标: {brief.goal}
                                    </div>
                                )}
                                {brief.cliffhanger && (
                                    <div className="px-2 py-1 bg-gray-100 rounded">
                                        🔥 悬念: {brief.cliffhanger}
                                    </div>
                                )}
                            </div>

                            {/* Actions */}
                            <div className="flex gap-2">
                                {!isCreated && (
                                    <Button
                                        size="sm"
                                        onClick={() => onCreateEpisode?.(brief)}
                                    >
                                        创建剧集
                                    </Button>
                                )}
                                {isCreated && (
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => linkedEpisodeId && window.open(`/episodes/${linkedEpisodeId}`, '_blank')}
                                    >
                                        查看剧集
                                    </Button>
                                )}
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => onEditBrief?.(brief)}
                                >
                                    <Edit className="w-3 h-3 mr-1" />
                                    编辑
                                </Button>
                                {!isCreated && (
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => onDeleteBrief?.(brief.id)}
                                    >
                                        <Trash2 className="w-3 h-3 mr-1" />
                                        删除
                                    </Button>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Add Brief Button */}
            <Button variant="outline" className="w-full">
                <Plus className="w-4 h-4 mr-2" />
                添加新分集
            </Button>
        </div>
    );
}
