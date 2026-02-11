import React from 'react';
import { Film, Eye, ExternalLink } from 'lucide-react';
import { StatusCard } from '../StatusCard';
import { Button } from '@/components/ui/Button';
import { EpisodeBrief } from '@/types/planning';

interface Episode {
    id: string;
    title: string;
    seriesId: string;
    status: string;
    createdAt: string;
}

interface EpisodeCreationStepProps {
    episodes?: Episode[];
    briefs?: EpisodeBrief[];
    onViewEpisode?: (episodeId: string) => void;
    onBackToBriefs?: () => void;
}

export function EpisodeCreationStep({
    episodes = [],
    briefs = [],
    onViewEpisode,
    onBackToBriefs,
}: EpisodeCreationStepProps) {
    const createdCount = episodes.length;
    const totalBriefs = briefs.length;
    const pendingCount = totalBriefs - createdCount;

    // No episodes created yet
    if (createdCount === 0) {
        return (
            <StatusCard
                title="创建剧集"
                icon={Film}
                status="pending"
                statusText="待创建"
            >
                <div className="text-center py-8">
                    <Film className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                    <p className="text-gray-600 mb-2">还未创建剧集</p>
                    <p className="text-sm text-gray-500">
                        {totalBriefs > 0
                            ? `你有 ${totalBriefs} 个 Brief 待创建剧集`
                            : '请先完成分集规划'
                        }
                    </p>
                </div>
                <div className="mt-4 flex justify-center">
                    <Button onClick={onBackToBriefs}>
                        {totalBriefs > 0 ? '返回规划分集' : '返回Arc规划'}
                    </Button>
                </div>
            </StatusCard>
        );
    }

    // Has episodes
    return (
        <div className="space-y-4">
            {/* Summary Card */}
            <StatusCard
                title="已创建剧集"
                icon={Film}
                status="success"
                statusText={`${createdCount} 个剧集`}
                actions={
                    pendingCount > 0 ? (
                        <Button onClick={onBackToBriefs}>
                            继续创建剩余 {pendingCount} 个
                        </Button>
                    ) : undefined
                }
            >
                <div className="grid grid-cols-3 gap-3">
                    <div className="text-center p-3 bg-blue-50 rounded border border-blue-200">
                        <div className="text-xl font-bold text-blue-900">{createdCount}</div>
                        <div className="text-xs text-blue-600 mt-1">已创建</div>
                    </div>
                    <div className="text-center p-3 bg-green-50 rounded border border-green-200">
                        <div className="text-xl font-bold text-green-900">
                            {episodes.filter(e => e.status === 'completed').length}
                        </div>
                        <div className="text-xs text-green-600 mt-1">已完成</div>
                    </div>
                    <div className="text-center p-3 bg-yellow-50 rounded border border-yellow-200">
                        <div className="text-xl font-bold text-yellow-900">
                            {episodes.filter(e => e.status === 'in_progress').length}
                        </div>
                        <div className="text-xs text-yellow-600 mt-1">制作中</div>
                    </div>
                </div>

                {pendingCount > 0 && (
                    <div className="mt-4 p-3 bg-blue-50 rounded border border-blue-200 text-sm text-blue-800">
                        💡 还有 {pendingCount} 个 Brief 未创建剧集，点击上方按钮继续创建
                    </div>
                )}
            </StatusCard>

            {/* Episode Cards */}
            <div className="space-y-3">
                <div className="text-sm font-medium text-gray-700 mb-2">
                    剧集列表 ({episodes.length})
                </div>
                {episodes.map((episode) => (
                    <div
                        key={episode.id}
                        className="border-2 border-gray-200 rounded-lg p-4 hover:border-blue-300 transition-colors bg-white"
                    >
                        <div className="flex items-start justify-between">
                            <div className="flex-1">
                                <div className="flex items-center gap-2 mb-2">
                                    <Film className="w-4 h-4 text-gray-400" />
                                    <h4 className="text-lg font-semibold text-gray-900">
                                        {episode.title}
                                    </h4>
                                    <span className={`
                    px-2 py-0.5 text-xs rounded
                    ${episode.status === 'completed'
                                            ? 'bg-green-100 text-green-700'
                                            : episode.status === 'in_progress'
                                                ? 'bg-yellow-100 text-yellow-700'
                                                : 'bg-gray-100 text-gray-700'
                                        }
                  `}>
                                        {episode.status === 'completed' ? '✓ 已完成' :
                                            episode.status === 'in_progress' ? '⏳ 制作中' :
                                                '📝 草稿'}
                                    </span>
                                </div>
                                <div className="text-xs text-gray-500">
                                    创建于 {new Date(episode.createdAt).toLocaleDateString('zh-CN')}
                                </div>
                            </div>
                            <div className="flex gap-2">
                                <Button
                                    size="sm"
                                    onClick={() => onViewEpisode?.(episode.id)}
                                >
                                    <Eye className="w-3 h-3 mr-1" />
                                    查看
                                </Button>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => window.open(`/episodes/${episode.id}`, '_blank')}
                                >
                                    <ExternalLink className="w-3 h-3 mr-1" />
                                    编辑
                                </Button>
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
