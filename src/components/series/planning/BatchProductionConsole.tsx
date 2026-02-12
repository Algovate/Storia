"use client";

import { useState, useCallback, useEffect } from "react";
import {
    BarChart3,
    Check,
    Play,
    Pause,
    RefreshCw,
    CheckCircle2,
    XCircle,
    Loader2,
    Clock,
    ChevronDown,
    ChevronUp,
    ListChecks,
    Layers3,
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

    const selectedStepLabels = STEP_OPTIONS
        .filter((step) => selectedSteps.has(step.value))
        .map((step) => step.label)
        .join(" / ");

    if (!isExpanded && !isRunning) {
        return (
            <div className="rounded-xl border bg-card p-6">
                <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="space-y-1">
                        <h3 className="text-lg font-semibold">批量生产控制台</h3>
                        <p className="text-sm text-muted-foreground">选择剧集与阶段，一次性下发生产任务</p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button variant="outline" size="sm" onClick={handleSelectAll}>
                            {selectedEpisodes.size === episodes.length ? "取消全选" : `全选 (${episodes.length})`}
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setIsExpanded(true)} type="button">
                            <ChevronDown className="h-4 w-4" />
                        </Button>
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-lg border bg-muted/20 px-3 py-2">
                        <div className="text-xs text-muted-foreground">已选剧集</div>
                        <div className="text-xl font-semibold">{selectedEpisodes.size}</div>
                    </div>
                    <div className="rounded-lg border bg-muted/20 px-3 py-2">
                        <div className="text-xs text-muted-foreground">生产阶段</div>
                        <div className="text-xl font-semibold">{selectedSteps.size}</div>
                    </div>
                    <div className="rounded-lg border bg-muted/20 px-3 py-2">
                        <div className="text-xs text-muted-foreground">总剧集数</div>
                        <div className="text-xl font-semibold">{episodes.length}</div>
                    </div>
                </div>

                <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center">
                    <p className="text-sm text-muted-foreground">
                        当前阶段: {selectedStepLabels || "未选择"}
                    </p>
                    {selectedEpisodes.size > 0 && selectedSteps.size > 0 && (
                        <Button onClick={handleStart} className="lg:ml-auto">
                            <Play className="h-4 w-4 mr-2" />
                            开始生产
                        </Button>
                    )}
                </div>
            </div>
        );
    }

    return (
        <div className="rounded-xl border bg-card p-6 space-y-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-primary/10 rounded-lg">
                        <Play className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                        <h3 className="font-semibold text-lg">批量生产任务</h3>
                        <p className="text-sm text-muted-foreground">
                            {isRunning ? "正在执行生产任务..." : "配置并启动自动化生产流程"}
                        </p>
                    </div>
                </div>
                {!isRunning && (
                    <Button type="button" variant="ghost" size="sm" onClick={() => setIsExpanded(false)}>
                        <ChevronUp className="h-4 w-4" />
                    </Button>
                )}
            </div>

            {summary && (
                <div className="rounded-xl border bg-muted/30 p-4">
                    <div className="mb-3 flex items-center justify-between">
                        <span className="inline-flex items-center gap-2 text-sm font-medium">
                            <BarChart3 className="h-4 w-4 text-primary" />
                            总进度
                        </span>
                        <span className="text-sm text-muted-foreground">{summary.completed}/{summary.total} ({summary.progress}%)</span>
                    </div>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                        <div
                            className="h-full bg-primary transition-all duration-300"
                            style={{ width: `${summary.progress}%` }}
                        />
                    </div>
                    {summary.failed > 0 && (
                        <p className="mt-2 text-xs text-red-500">{summary.failed} 个任务失败</p>
                    )}
                </div>
            )}

            {!isRunning && (
                <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                    <div className="space-y-4 xl:col-span-8">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <div className="h-6 w-6 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">1</div>
                                <h4 className="font-medium">选择剧集</h4>
                                <span className="text-xs text-muted-foreground">已选 {selectedEpisodes.size}/{episodes.length}</span>
                            </div>
                            <Button type="button" variant="ghost" size="sm" onClick={handleSelectAll} className="h-8">
                                {selectedEpisodes.size === episodes.length ? "取消全选" : "全选所有"}
                            </Button>
                        </div>

                        <div className="grid grid-cols-2 lg:grid-cols-4 xl:grid-cols-4 gap-3 max-h-[340px] overflow-y-auto pr-2 custom-scrollbar">
                            {episodes.map((ep) => (
                                <label
                                    key={ep.id}
                                    className={`group flex flex-col gap-2 rounded-xl border p-3 transition-all duration-200 cursor-pointer ${selectedEpisodes.has(ep.id)
                                        ? "border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20"
                                        : "hover:bg-muted/40 hover:border-primary/30"
                                        }`}
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <input
                                            type="checkbox"
                                            checked={selectedEpisodes.has(ep.id)}
                                            onChange={() => handleToggleEpisode(ep.id)}
                                            className="mt-0.5 h-4 w-4 rounded border-gray-300 text-primary focus:ring-primary"
                                        />
                                        <div className="text-[10px] rounded-full px-1.5 py-0.5 font-medium bg-muted text-muted-foreground">
                                            {ep.panelCount && ep.panelCount > 0 ? `${ep.panelCount} 分镜` : "无分镜"}
                                        </div>
                                    </div>
                                    <span className="line-clamp-2 text-sm font-medium leading-relaxed text-foreground/90 group-hover:text-primary transition-colors">
                                        {ep.name}
                                    </span>
                                </label>
                            ))}
                        </div>
                    </div>

                    <div className="space-y-4 rounded-xl border p-4 xl:col-span-4">
                        <div className="flex items-center gap-2">
                            <div className="h-6 w-6 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary">2</div>
                            <h4 className="font-medium">生产阶段</h4>
                        </div>
                        <div className="space-y-3">
                            {STEP_OPTIONS.map((step, index) => (
                                <label
                                    key={step.value}
                                    className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer transition-all ${selectedSteps.has(step.value)
                                        ? "border-primary bg-primary/5 shadow-sm"
                                        : "hover:bg-muted/40"
                                        }`}
                                >
                                    <input
                                        type="checkbox"
                                        checked={selectedSteps.has(step.value)}
                                        onChange={() => handleToggleStep(step.value)}
                                        className="sr-only"
                                    />
                                    <div className={`mt-0.5 flex h-5 w-5 items-center justify-center rounded border ${selectedSteps.has(step.value)
                                        ? "border-primary bg-primary text-primary-foreground"
                                        : "border-muted-foreground/30"
                                        }`}>
                                        {selectedSteps.has(step.value) && <Check className="h-3 w-3" />}
                                    </div>
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-2 text-sm font-semibold">
                                            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-muted text-[11px]">
                                                {index + 1}
                                            </span>
                                            {step.label}
                                        </div>
                                        <p className="mt-1 text-xs text-muted-foreground">{step.description}</p>
                                    </div>
                                </label>
                            ))}
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="rounded-lg border bg-muted/20 p-3">
                                <div className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                                    <Layers3 className="h-3.5 w-3.5" />
                                    已选阶段
                                </div>
                                <div className="text-lg font-semibold">{selectedSteps.size}</div>
                            </div>
                            <div className="rounded-lg border bg-muted/20 p-3">
                                <div className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                                    <ListChecks className="h-3.5 w-3.5" />
                                    批量任务数
                                </div>
                                <div className="text-lg font-semibold">{selectedEpisodes.size * selectedSteps.size}</div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {episodeStatuses.length > 0 && (
                <div className="space-y-3 border-t pt-5">
                    <h4 className="font-medium">剧集进度</h4>
                    <div className="space-y-2">
                        {episodeStatuses.map((ep) => (
                            <div key={ep.episodeId} className="rounded-lg border px-3 py-2">
                                <div className="flex items-center gap-3">
                                    {STATUS_ICONS[ep.status]}
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="truncate font-medium">{ep.episodeName}</span>
                                            <span className="text-xs text-muted-foreground">{STATUS_LABELS[ep.status]}</span>
                                        </div>
                                    </div>
                                </div>
                                {ep.status === "processing" && (
                                    <div className="mt-2 h-1.5 rounded-full bg-muted overflow-hidden">
                                        <div
                                            className="h-full bg-blue-500 transition-all duration-300"
                                            style={{ width: `${ep.progress}%` }}
                                        />
                                    </div>
                                )}
                                {ep.error && <p className="mt-1 text-xs text-red-500 truncate">{ep.error}</p>}
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <div className="flex justify-end gap-3 pt-4 border-t">
                {isRunning ? (
                    <Button type="button" variant="outline" onClick={stopBatchProduction}>
                        <Pause className="h-4 w-4 mr-2" />
                        停止
                    </Button>
                ) : (
                    <>
                        {summary && summary.failed > 0 && (
                            <Button type="button" variant="outline" onClick={retryFailed}>
                                <RefreshCw className="h-4 w-4 mr-2" />
                                重试失败 ({summary.failed})
                            </Button>
                        )}
                        <Button
                            type="button"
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
