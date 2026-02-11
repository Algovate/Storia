import React, { useState } from 'react';
import { Sparkles, Play, AlertTriangle, Loader2 } from 'lucide-react';
import { StatusCard } from '../StatusCard';
import { Button } from '@/components/ui/Button';
import { StoryKnowledgeBase } from '@/lib/ai/story/types';

interface DeepAnalysisStepProps {
    storyBible?: StoryKnowledgeBase;
    isAnalyzing?: boolean;
    analysisProgress?: number;
    statusMessage?: string;
    onStartAnalysis?: () => void;
    onSkip?: () => void;
    onViewDetails?: () => void;
    onNext?: () => void;
}

export function DeepAnalysisStep({
    storyBible,
    isAnalyzing,
    analysisProgress = 0,
    statusMessage,
    onStartAnalysis,
    onSkip,
    onViewDetails,
    onNext,
}: DeepAnalysisStepProps) {
    // Analyzing state
    if (isAnalyzing) {
        return (
            <StatusCard
                title="深度分析进行中..."
                icon={Loader2}
                status="info"
                statusText="处理中"
            >
                <div className="space-y-4">
                    <div>
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-sm text-gray-600">分析进度</span>
                            <span className="text-sm font-medium text-blue-600">{analysisProgress}%</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                            <div
                                className="bg-blue-500 h-2 rounded-full transition-all duration-300"
                                style={{ width: `${analysisProgress}%` }}
                            />
                        </div>
                    </div>
                    <div className="text-sm text-gray-600">
                        <p>{statusMessage || "AI 正在分析章节内容，提取角色、情节和世界观设定..."}</p>
                        <p className="mt-2 text-xs text-gray-500">预计剩余时间: {Math.ceil((100 - analysisProgress) / 20)} 分钟</p>
                    </div>
                </div>
            </StatusCard>
        );
    }

    // No story bible yet
    if (!storyBible) {
        return (
            <StatusCard
                title="深度分析"
                icon={Sparkles}
                status="warning"
                statusText="推荐"
                actions={
                    <>
                        <Button onClick={onStartAnalysis}>
                            <Play className="w-4 h-4 mr-2" />
                            开始深度分析
                        </Button>
                        <Button variant="ghost" onClick={onSkip}>
                            跳过此步
                        </Button>
                    </>
                }
            >
                <div className="space-y-4">
                    <div className="flex items-start gap-3 p-3 bg-yellow-50 rounded border border-yellow-200">
                        <AlertTriangle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                        <div className="text-sm text-yellow-800">
                            <p className="font-medium">未进行深度分析</p>
                            <p className="mt-1">建议先进行深度分析以获得更准确的剧情篇章规划</p>
                        </div>
                    </div>

                    <div>
                        <div className="text-sm font-medium text-gray-700 mb-2">深度分析可以:</div>
                        <ul className="space-y-2">
                            <li className="flex items-start gap-2 text-sm text-gray-600">
                                <span className="text-green-500 mt-1">✓</span>
                                <span>自动提取主要角色档案（姓名、外貌、性格）</span>
                            </li>
                            <li className="flex items-start gap-2 text-sm text-gray-600">
                                <span className="text-green-500 mt-1">✓</span>
                                <span>分析世界观设定（魔法系统、科技设定、社会规则）</span>
                            </li>
                            <li className="flex items-start gap-2 text-sm text-gray-600">
                                <span className="text-green-500 mt-1">✓</span>
                                <span>生成章节摘要和关键情节点</span>
                            </li>
                            <li className="flex items-start gap-2 text-sm text-gray-600">
                                <span className="text-green-500 mt-1">✓</span>
                                <span>为后续的剧情篇章规划提供更准确的上下文</span>
                            </li>
                        </ul>
                    </div>

                    <div className="text-xs text-gray-500 p-3 bg-gray-50 rounded">
                        <strong>预计耗时:</strong> 2-5 分钟（取决于章节数量）
                    </div>
                </div>
            </StatusCard>
        );
    }

    // Has story bible
    return (
        <StatusCard
            title="Story Bible"
            icon={Sparkles}
            status="success"
            statusText="✅ 已生成"
            actions={
                <>
                    <Button variant="outline" onClick={onViewDetails}>
                        查看详情
                    </Button>
                    <Button variant="outline" onClick={onStartAnalysis}>
                        重新分析
                    </Button>
                    {onNext && (
                        <Button onClick={onNext} className="ml-2">
                            下一步：剧情规划
                        </Button>
                    )}
                </>
            }
        >
            <div className="space-y-4">
                <div className="text-sm text-gray-600">
                    更新时间: {storyBible.updatedAt ? new Date(storyBible.updatedAt).toLocaleString('zh-CN') : '未知'}
                </div>

                <div className="grid grid-cols-3 gap-3">
                    <div className="text-center p-3 bg-blue-50 rounded border border-blue-200">
                        <div className="text-xl font-bold text-blue-900">
                            {storyBible.characters?.length || 0}
                        </div>
                        <div className="text-xs text-blue-600 mt-1">主要角色</div>
                    </div>
                    <div className="text-center p-3 bg-green-50 rounded border border-green-200">
                        <div className="text-xl font-bold text-green-900">
                            {storyBible.worldRules?.length || 0}
                        </div>
                        <div className="text-xs text-green-600 mt-1">世界规则</div>
                    </div>
                    <div className="text-center p-3 bg-purple-50 rounded border border-purple-200">
                        <div className="text-xl font-bold text-purple-900">
                            {Object.keys(storyBible.chapterSummaries || {}).length}
                        </div>
                        <div className="text-xs text-purple-600 mt-1">章节分析</div>
                    </div>
                </div>

                {storyBible.seriesSummary && (
                    <div>
                        <div className="text-sm font-medium text-gray-700 mb-2">系列概述</div>
                        <div className="text-sm text-gray-600 p-3 bg-gray-50 rounded line-clamp-4">
                            {typeof storyBible.seriesSummary === 'string' ? (
                                storyBible.seriesSummary
                            ) : (
                                <>
                                    <p className="font-medium mb-1">{storyBible.seriesSummary.logline}</p>
                                    <p>{storyBible.seriesSummary.synopsis}</p>
                                </>
                            )}
                        </div>
                    </div>
                )}

                {storyBible.characters && storyBible.characters.length > 0 && (
                    <div>
                        <div className="text-sm font-medium text-gray-700 mb-2">
                            主要角色 ({storyBible.characters.length})
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {storyBible.characters.slice(0, 8).map((char, index) => (
                                <div
                                    key={index}
                                    className="px-3 py-1.5 bg-blue-50 text-blue-700 text-sm rounded border border-blue-200"
                                >
                                    {char.name}
                                </div>
                            ))}
                            {storyBible.characters.length > 8 && (
                                <div className="px-3 py-1.5 bg-gray-100 text-gray-600 text-sm rounded">
                                    +{storyBible.characters.length - 8} 更多
                                </div>
                            )}
                        </div>
                    </div>
                )}
            </div>
        </StatusCard>
    );
}
