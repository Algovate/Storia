"use client";

import { useState, useCallback, useEffect } from "react";
import {
    Play,
    Pause,
    RefreshCw,
    CheckCircle2,
    XCircle,
    Loader2,
    Clock,
    ChevronDown,
    ChevronUp,
} from "lucide-react";
import { Button } from "@/components/ui";
import { useSeriesBatchProduction, type ProductionStep, type EpisodeProductionStatus } from "@/hooks/useSeriesBatchProduction";

interface Episode {
    id: string;
    name: string;
    story?: string | null;
    panelCount?: number;
}

interface BatchProductionConsoleProps {
    seriesId: string;
    episodes: Episode[];
    onComplete?: () => void;
}

const STEP_OPTIONS: Array<{ value: ProductionStep; label: string; description: string }> = [
    { value: "parse", label: "故事解析", description: "解析故事生成场景和分镜" },
    { value: "panels", label: "分镜生成", description: "生成分镜图片" },
    { value: "audio", label: "音频生成", description: "生成配音和音效" },
    { value: "video", label: "视频生成", description: "合成最终视频" },
];

const STATUS_ICONS: Record<EpisodeProductionStatus["status"], React.ReactNode> = {
    pending: <Clock className="h-4 w-4 text-muted-foreground" />,
    processing: <Loader2 className="h-4 w-4 animate-spin text-blue-500" />,
    completed: <CheckCircle2 className="h-4 w-4 text-green-500" />,
    failed: <XCircle className="h-4 w-4 text-red-500" />,
    skipped: <Clock className="h-4 w-4 text-yellow-500" />,
};

const STATUS_LABELS: Record<EpisodeProductionStatus["status"], string> = {
    pending: "等待中",
    processing: "进行中",
    completed: "已完成",
    failed: "失败",
    skipped: "已跳过",
};

export function BatchProductionConsole({ seriesId, episodes, onComplete }: BatchProductionConsoleProps) {
    const [selectedEpisodes, setSelectedEpisodes] = useState<Set<string>>(new Set());
    const [selectedSteps, setSelectedSteps] = useState<Set<ProductionStep>>(new Set(["parse"]));
    const [isExpanded, setIsExpanded] = useState(false);

    const {
        isRunning,
        episodeStatuses,
        summary,
        startBatchProduction,
        stopBatchProduction,
        retryFailed,
    } = useSeriesBatchProduction({ seriesId });

    // Handle completion
    useEffect(() => {
        if (summary && summary.pending === 0 && summary.total > 0) {
            onComplete?.();
        }
    }, [summary, onComplete]);

    const handleToggleEpisode = useCallback((id: string) => {
        setSelectedEpisodes(prev => {
            const next = new Set(prev);
            if (next.has(id)) {
                next.delete(id);
            } else {
                next.add(id);
            }
            return next;
        });
    }, []);

    const handleSelectAll = useCallback(() => {
        if (selectedEpisodes.size === episodes.length) {
            setSelectedEpisodes(new Set());
        } else {
            setSelectedEpisodes(new Set(episodes.map(ep => ep.id)));
        }
    }, [episodes, selectedEpisodes.size]);

    const handleToggleStep = useCallback((step: ProductionStep) => {
        setSelectedSteps(prev => {
            const next = new Set(prev);
            if (next.has(step)) {
                next.delete(step);
            } else {
                next.add(step);
            }
            return next;
        });
    }, []);

    const handleStart = useCallback(async () => {
        const success = await startBatchProduction(
            Array.from(selectedEpisodes),
            Array.from(selectedSteps)
        );
        if (success) {
            setIsExpanded(true);
        }
    }, [selectedEpisodes, selectedSteps, startBatchProduction]);

    if (!isExpanded && !isRunning) {
        return (
            <div className="border rounded-xl p-6 bg-card">
                <div className="flex justify-between items-start mb-6">
                    <div>
                        <h3 className="font-medium text-lg mb-1">批量生产控制台</h3>
                        <p className="text-sm text-muted-foreground">
                            选择剧集和步骤，批量执行生产任务
                        </p>
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => setIsExpanded(true)}>
                        <ChevronDown className="h-4 w-4" />
                    </Button>
                </div>

                {/* Quick Start */}
                <div className="flex items-center gap-3">
                    <Button
                        onClick={handleSelectAll}
                        variant="outline"
                        size="sm"
                    >
                        {selectedEpisodes.size === episodes.length ? "取消全选" : `全选 (${episodes.length})`}
                    </Button>
                    <span className="text-sm text-muted-foreground">
                        已选择 {selectedEpisodes.size} 个剧集
                    </span>
                    {selectedEpisodes.size > 0 && selectedSteps.size > 0 && (
                        <Button onClick={handleStart} className="ml-auto">
                            <Play className="h-4 w-4 mr-2" />
                            开始生产
                        </Button>
                    )}
                </div>
            </div>
        );
    }

    return (
        <div className="border rounded-xl p-6 bg-card space-y-6">
            {/* Header */}
            <div className="flex justify-between items-center mb-6">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary/10 rounded-lg">
                        <Play className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                        <h3 className="font-semibold text-lg">批量生产任务</h3>
                        <p className="text-xs text-muted-foreground">
                            {isRunning ? "正在执行生产任务..." : "配置并启动自动化生产流程"}
                        </p>
                    </div>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setIsExpanded(false)}>
                    <ChevronUp className="h-4 w-4" />
                </Button>
            </div>

            {/* Progress Summary */}
            {summary && (
                <div className="bg-muted/50 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium">总进度</span>
                        <span className="text-sm text-muted-foreground">
                            {summary.completed}/{summary.total} ({summary.progress}%)
                        </span>
                    </div>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                        <div
                            className="h-full bg-primary transition-all duration-300"
                            style={{ width: `${summary.progress}%` }}
                        />
                    </div>
                    {summary.failed > 0 && (
                        <p className="text-sm text-red-500 mt-2">
                            {summary.failed} 个任务失败
                        </p>
                    )}
                </div>
            )}

            {/* Episode Selection */}
            {!isRunning && (
                <div className="space-y-4">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <div className="h-6 w-6 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">1</div>
                            <h4 className="font-medium">选择剧集</h4>
                        </div>
                        <Button variant="ghost" size="sm" onClick={handleSelectAll} className="h-8">
                            {selectedEpisodes.size === episodes.length ? "取消全选" : "全选所有"}
                        </Button>
                    </div>

                    <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-3 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                        {episodes.map(ep => (
                            <label
                                key={ep.id}
                                className={`relative group flex flex-col p-3 rounded-xl border cursor-pointer transition-all duration-200 ${selectedEpisodes.has(ep.id)
                                    ? "border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20"
                                    : "hover:bg-muted/50 hover:border-primary/30"
                                    }`}
                            >
                                <div className="flex items-start justify-between mb-2">
                                    <input
                                        type="checkbox"
                                        checked={selectedEpisodes.has(ep.id)}
                                        onChange={() => handleToggleEpisode(ep.id)}
                                        className="h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary mt-0.5"
                                    />
                                    {ep.panelCount && ep.panelCount > 0 && (
                                        <span className="text-[10px] bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-300 px-1.5 py-0.5 rounded-full font-medium">
                                            {ep.panelCount} 分镜
                                        </span>
                                    )}
                                </div>
                                <span className="text-sm font-medium line-clamp-2 leading-relaxed text-foreground/90 group-hover:text-primary transition-colors">
                                    {ep.name}
                                </span>
                            </label>
                        ))}
                    </div>
                </div>
            )}

            {/* Step Selection - Visual Stepper */}
            {!isRunning && (
                <div className="space-y-4 pt-4 border-t">
                    <div className="flex items-center gap-2 mb-4">
                        <div className="h-6 w-6 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">2</div>
                        <h4 className="font-medium">生产步骤配置</h4>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        {STEP_OPTIONS.map((step, index) => (
                            <label
                                key={step.value}
                                className={`relative flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-all ${selectedSteps.has(step.value)
                                    ? "border-primary bg-primary/5 shadow-sm"
                                    : "hover:bg-muted/50 opacity-70 hover:opacity-100"
                                    }`}
                            >
                                <div className={`mt-0.5 p-1.5 rounded-full border ${selectedSteps.has(step.value) ? "bg-primary border-primary text-primary-foreground" : "bg-transparent border-muted-foreground/30"}`}>
                                    {selectedSteps.has(step.value) && <CheckCircle2 className="h-3 w-3" />}
                                    <input
                                        type="checkbox"
                                        checked={selectedSteps.has(step.value)}
                                        onChange={() => handleToggleStep(step.value)}
                                        className="sr-only"
                                    />
                                </div>
                                <div>
                                    <div className="font-semibold text-sm mb-1">{step.label}</div>
                                    <div className="text-xs text-muted-foreground leading-snug">{step.description}</div>
                                </div>

                                {/* Connector Line (Visual only) */}
                                {index < STEP_OPTIONS.length - 1 && (
                                    <div className="absolute top-1/2 -right-2 transform -translate-y-1/2 hidden lg:block text-muted-foreground/20">
                                        <ChevronDown className="h-4 w-4 -rotate-90" />
                                    </div>
                                )}
                            </label>
                        ))}
                    </div>
                </div>
            )}

            {/* Episode Status List */}
            {episodeStatuses.length > 0 && (
                <div className="space-y-2">
                    <h4 className="font-medium">剧集进度</h4>
                    <div className="divide-y">
                        {episodeStatuses.map(ep => (
                            <div key={ep.episodeId} className="py-3 flex items-center gap-4">
                                {STATUS_ICONS[ep.status]}
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between">
                                        <span className="font-medium truncate">{ep.episodeName}</span>
                                        <span className="text-sm text-muted-foreground">
                                            {STATUS_LABELS[ep.status]}
                                        </span>
                                    </div>
                                    {ep.status === "processing" && (
                                        <div className="mt-1 h-1.5 bg-muted rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-blue-500 transition-all duration-300"
                                                style={{ width: `${ep.progress}%` }}
                                            />
                                        </div>
                                    )}
                                    {ep.error && (
                                        <p className="text-xs text-red-500 mt-1 truncate">{ep.error}</p>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Actions */}
            <div className="flex justify-end gap-3 pt-4 border-t">
                {isRunning ? (
                    <Button variant="outline" onClick={stopBatchProduction}>
                        <Pause className="h-4 w-4 mr-2" />
                        停止
                    </Button>
                ) : (
                    <>
                        {summary && summary.failed > 0 && (
                            <Button variant="outline" onClick={retryFailed}>
                                <RefreshCw className="h-4 w-4 mr-2" />
                                重试失败 ({summary.failed})
                            </Button>
                        )}
                        <Button
                            onClick={handleStart}
                            disabled={selectedEpisodes.size === 0 || selectedSteps.size === 0}
                        >
                            <Play className="h-4 w-4 mr-2" />
                            {episodeStatuses.length > 0 ? "重新开始" : "开始生产"}
                        </Button>
                    </>
                )}
            </div>
        </div>
    );
}
