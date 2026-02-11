import React from 'react';
import { Film, Play, Edit, Eye, Plus } from 'lucide-react';
import { StatusCard } from '../StatusCard';
import { Button } from '@/components/ui/Button';
import { StoryArc } from '@/lib/ai/story/types';

interface ArcPlanningStepProps {
    arcs?: StoryArc[];
    onPlanArcs?: () => void;
    onCreateArc?: () => void;
    onEditArc?: (arcId: string) => void;
    onViewArc?: (arcId: string) => void;
    onPlanEpisodes?: (arcId: string) => void;
}

export function ArcPlanningStep({
    arcs,
    onPlanArcs,
    onCreateArc,
    onEditArc,
    onViewArc,
    onPlanEpisodes,
}: ArcPlanningStepProps) {
    const hasArcs = arcs && arcs.length > 0;

    if (!hasArcs) {
        return (
            <StatusCard
                title="剧情篇章规划"
                icon={Film}
                status="pending"
                statusText="待规划"
                actions={
                    <>
                        <Button onClick={onPlanArcs}>
                            <Play className="w-4 h-4 mr-2" />
                            AI 自动规划
                        </Button>
                        <Button variant="outline" onClick={onCreateArc}>
                            <Plus className="w-4 h-4 mr-2" />
                            手动创建Arc
                        </Button>
                    </>
                }
            >
                <div className="space-y-4">
                    <p className="text-gray-600">
                        AI 将分析章节内容，自动划分为逻辑连贯的剧情篇章（Arc）
                    </p>

                    <div>
                        <div className="text-sm font-medium text-gray-700 mb-2">AI 将为你:</div>
                        <ul className="space-y-2">
                            <li className="flex items-start gap-2 text-sm text-gray-600">
                                <span className="text-blue-500 mt-1">•</span>
                                <span>按叙事结构划分逻辑篇章</span>
                            </li>
                            <li className="flex items-start gap-2 text-sm text-gray-600">
                                <span className="text-blue-500 mt-1">•</span>
                                <span>生成中文标题和详细描述</span>
                            </li>
                            <li className="flex items-start gap-2 text-sm text-gray-600">
                                <span className="text-blue-500 mt-1">•</span>
                                <span>建议每个Arc的剧集数量</span>
                            </li>
                            <li className="flex items-start gap-2 text-sm text-gray-600">
                                <span className="text-blue-500 mt-1">•</span>
                                <span>保持章节的连续性和完整性</span>
                            </li>
                        </ul>
                    </div>

                    <div className="text-xs text-gray-500 p-3 bg-blue-50 rounded border border-blue-200">
                        <strong>💡 提示:</strong> 如果已完成深度分析，AI 将基于 Story Bible 生成更准确的Arc划分
                    </div>
                </div>
            </StatusCard>
        );
    }

    return (
        <div className="space-y-4">
            <StatusCard
                title={`剧情篇章 (${arcs.length}个)`}
                icon={Film}
                status="success"
                statusText="✅ 已规划"
                actions={
                    <>
                        <Button variant="outline" onClick={onCreateArc}>
                            <Plus className="w-4 h-4 mr-2" />
                            添加Arc
                        </Button>
                        <Button variant="outline" onClick={onPlanArcs}>
                            重新规划全部
                        </Button>
                    </>
                }
            >
                <div className="text-sm text-gray-600 mb-4">
                    已将内容划分为 {arcs.length} 个剧情篇章，点击下方卡片查看详情或规划分集
                </div>
            </StatusCard>

            {/* Arc Cards */}
            <div className="space-y-3">
                {arcs.map((arc, index) => {
                    const hasEpisodes = false; // TODO: Check if arc has episode briefs
                    const episodeCount = 0; // TODO: Get actual episode count

                    return (
                        <div
                            key={arc.id}
                            className="border-2 border-gray-200 rounded-lg p-4 hover:border-blue-300 transition-colors bg-white"
                        >
                            <div className="flex items-start justify-between mb-3">
                                <div className="flex-1">
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className="text-xs font-medium text-gray-500">Arc {index + 1}</span>
                                        <h4 className="text-lg font-semibold text-gray-900">{arc.name}</h4>
                                    </div>
                                    <p className="text-sm text-gray-600 line-clamp-2">{arc.description}</p>
                                </div>
                            </div>

                            <div className="flex items-center gap-4 mb-3 text-sm text-gray-600">
                                <span>📖 {arc.chapterIds?.length || 0} 章节</span>
                                <span>📺 建议 {arc.suggestedEpisodes || 0} 集</span>
                                {hasEpisodes && <span className="text-green-600">✅ 已规划 {episodeCount} 个Brief</span>}
                                {!hasEpisodes && <span className="text-yellow-600">⏸️ 未规划分集</span>}
                            </div>

                            <div className="flex gap-2">
                                <Button
                                    size="sm"
                                    onClick={() => onPlanEpisodes?.(arc.id)}
                                    disabled={hasEpisodes}
                                >
                                    {hasEpisodes ? '查看分集' : '规划分集'}
                                </Button>
                                <Button size="sm" variant="outline" onClick={() => onEditArc?.(arc.id)}>
                                    <Edit className="w-3 h-3 mr-1" />
                                    编辑
                                </Button>
                                <Button size="sm" variant="outline" onClick={() => onViewArc?.(arc.id)}>
                                    <Eye className="w-3 h-3 mr-1" />
                                    查看
                                </Button>
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
