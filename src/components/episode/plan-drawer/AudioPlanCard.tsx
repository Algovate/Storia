
import { Button } from "@/components/ui";
import { Music2, Loader2 } from "lucide-react";
import type { AudioDirectorPlan } from "@/types/audioDirectorPlan";
import type { AsyncTask } from "@/types/task";
import type { AudioSegmentStrategy } from "@/hooks/panels/useVideoConfig";

interface AudioPlanCardProps {
    audioSegments: NonNullable<AudioDirectorPlan>['segments'];
    audioSegmentStrategy: AudioSegmentStrategy;
    onAudioSegmentStrategyChange: (value: AudioSegmentStrategy) => void;
    applyTask: AsyncTask | null;
    isApplyingAudioPlan: boolean;
    isGeneratingAudioBgm: boolean;
    onApplyAudioPlan: () => Promise<void>;
    onGenerateAudioBgm: () => Promise<void>;
    onCancelApplyTask: () => Promise<void>;
    onJumpToPanel?: (panelId: string) => void;
    panelOrderById: Map<string, number>;
}

export function AudioPlanCard({
    audioSegments,
    audioSegmentStrategy,
    onAudioSegmentStrategyChange,
    applyTask,
    isApplyingAudioPlan,
    isGeneratingAudioBgm,
    onApplyAudioPlan,
    onGenerateAudioBgm,
    onCancelApplyTask,
    onJumpToPanel,
    panelOrderById,
}: AudioPlanCardProps) {

    const fixedSegmentCount = (typeof audioSegmentStrategy === "object" && audioSegmentStrategy.mode === "fixed")
        ? audioSegmentStrategy.count
        : 3;

    const handleSegmentStrategyChange = (mode: "auto" | "single" | "fixed") => {
        if (mode === "auto" || mode === "single") {
            onAudioSegmentStrategyChange(mode);
        } else {
            onAudioSegmentStrategyChange({ mode: "fixed", count: Math.max(1, fixedSegmentCount || 3) });
        }
    };

    return (
        <div className="rounded-lg border bg-muted/10 p-3">
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                    <Music2 className="h-4 w-4 text-primary" />
                    <span className="text-sm font-medium">音频计划</span>
                </div>
                <span className="text-xs text-muted-foreground">
                    {audioSegments.length ? `${audioSegments.length} 段` : "未生成"}
                </span>
            </div>
            <div className="mt-2 flex items-center gap-3 text-[11px] text-muted-foreground">
                <div className="flex items-center gap-1">
                    <span className="inline-block w-10 h-1.5 rounded-full bg-muted overflow-hidden">
                        <span className="block h-full w-1/2 bg-primary/70" />
                    </span>
                    能量
                </div>
                <div>BPM: 60-140</div>
            </div>
            <div className="mt-3 space-y-1.5">
                <div className="text-xs font-semibold text-muted-foreground">配乐分段策略</div>
                <div className="flex flex-wrap items-center gap-2">
                    <Button
                        size="sm"
                        variant={audioSegmentStrategy === "auto" ? "default" : "outline"}
                        onClick={() => handleSegmentStrategyChange("auto")}
                    >
                        自动分段
                    </Button>
                    <Button
                        size="sm"
                        variant={audioSegmentStrategy === "single" ? "default" : "outline"}
                        onClick={() => handleSegmentStrategyChange("single")}
                    >
                        整片一首
                    </Button>
                    <Button
                        size="sm"
                        variant={typeof audioSegmentStrategy === "object" && audioSegmentStrategy.mode === "fixed" ? "default" : "outline"}
                        onClick={() => handleSegmentStrategyChange("fixed")}
                    >
                        固定段数
                    </Button>
                    {typeof audioSegmentStrategy === "object" && audioSegmentStrategy.mode === "fixed" && (
                        <input
                            type="number"
                            min={1}
                            className="h-9 w-20 rounded-md border bg-background px-2 text-xs"
                            value={fixedSegmentCount}
                            onChange={(e) => {
                                const next = Math.max(1, Math.round(Number(e.target.value) || 1));
                                onAudioSegmentStrategyChange({ mode: "fixed", count: next });
                            }}
                        />
                    )}
                </div>
                <p className="text-[11px] text-muted-foreground">
                    仅“智能导演 · 仅音频”分析时生效；固定段数会按场景优先切段，不足时均分。
                </p>
            </div>
            {applyTask && (
                <div className="mt-2 flex items-center justify-between rounded-md border bg-background/70 px-2 py-1 text-[11px]">
                    <span className="text-muted-foreground">
                        任务状态: {applyTask.status === "PENDING" ? "等待中" : applyTask.status === "RUNNING" ? "处理中" : applyTask.status === "SUCCEEDED" ? "已完成" : applyTask.status === "FAILED" ? "失败" : "已取消"}
                    </span>
                    <div className="flex items-center gap-2">
                        <div className="w-24 h-1.5 rounded-full bg-muted overflow-hidden">
                            <div
                                className="h-full bg-primary/70"
                                style={{ width: `${applyTask.progress ?? 0}%` }}
                            />
                        </div>
                        {(applyTask.status === "PENDING" || applyTask.status === "RUNNING") && (
                            <Button
                                size="sm"
                                variant="ghost"
                                className="h-6 px-2 text-[10px]"
                                onClick={onCancelApplyTask}
                            >
                                取消
                            </Button>
                        )}
                    </div>
                </div>
            )}
            {audioSegments.length ? (
                <>
                    <div className="mt-2 space-y-1">
                        {audioSegments.map(segment => {
                            const startOrder = panelOrderById.get(segment.startPanelId);
                            const endOrder = panelOrderById.get(segment.endPanelId);
                            // 1-based indexing for display
                            const rangeLabel = Number.isFinite(startOrder) && Number.isFinite(endOrder)
                                ? `#${(startOrder as number) + 1} - #${(endOrder as number) + 1}`
                                : "分镜范围未知";
                            return (
                                <button
                                    key={segment.segmentId}
                                    type="button"
                                    onClick={() => onJumpToPanel?.(segment.startPanelId)}
                                    className="w-full flex items-center justify-between text-xs bg-background/70 px-2 py-1 rounded-md hover:bg-background"
                                    title="跳转到分段起点"
                                >
                                    <div className="flex items-center gap-2">
                                        <span className="text-muted-foreground">{rangeLabel}</span>
                                        <span>{segment.mood}</span>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <div className="w-20 h-1.5 rounded-full bg-muted overflow-hidden">
                                            <div
                                                className="h-full bg-primary/70"
                                                style={{ width: `${Math.round((segment.energy || 0.6) * 100)}%` }}
                                            />
                                        </div>
                                        <span className="text-muted-foreground">{segment.bpmRange?.[0]}-{segment.bpmRange?.[1]} BPM</span>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                    <div className="mt-3 flex items-center gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={onApplyAudioPlan}
                            disabled={isApplyingAudioPlan}
                        >
                            {isApplyingAudioPlan ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : null}
                            重新应用音频计划
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={onGenerateAudioBgm}
                            disabled={isGeneratingAudioBgm}
                        >
                            {isGeneratingAudioBgm ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : null}
                            生成分段 BGM
                        </Button>
                    </div>
                </>
            ) : (
                <div className="text-xs text-muted-foreground mt-2">
                    先运行“智能导演 · 仅音频”生成分段计划
                </div>
            )}
        </div>
    );
}
