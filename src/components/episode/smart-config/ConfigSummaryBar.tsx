import { Badge } from "@/components/ui";
import { BarChart3, RefreshCw, Target, Clock } from "lucide-react";
import { formatTime } from "@/lib/config/timeline";

interface ConfigSummaryBarProps {
    totalCount: number;
    changedCount: number;
    endFrameRecommendedCount: number;
    currentTotalDuration?: number;
    recommendedTotalDuration?: number;
    targetDuration?: number | null;
}

export function ConfigSummaryBar({
    totalCount,
    changedCount,
    endFrameRecommendedCount,
    currentTotalDuration,
    recommendedTotalDuration,
    targetDuration,
}: ConfigSummaryBarProps) {
    const hasDurationStats = currentTotalDuration !== undefined && recommendedTotalDuration !== undefined;
    const durationDelta = hasDurationStats ? recommendedTotalDuration - currentTotalDuration : 0;
    const durationDeltaLabel = hasDurationStats && Math.abs(durationDelta) > 0.5
        ? `${durationDelta > 0 ? "+" : "-"}${formatTime(Math.abs(durationDelta))}`
        : "对齐";
    const currentTargetDelta = targetDuration !== null && targetDuration !== undefined && hasDurationStats
        ? currentTotalDuration - targetDuration
        : null;
    const recommendedTargetDelta = targetDuration !== null && targetDuration !== undefined && hasDurationStats
        ? recommendedTotalDuration - targetDuration
        : null;
    const formatDelta = (value: number | null) => {
        if (value === null) return null;
        if (Math.abs(value) < 0.5) return "对齐";
        return `${value > 0 ? "+" : "-"}${formatTime(Math.abs(value))}`;
    };
    const formatDeltaClass = (value: number | null) => {
        if (value === null) return "text-muted-foreground";
        if (Math.abs(value) < 2) return "text-emerald-600";
        return value > 0 ? "text-red-600" : "text-amber-600";
    };

    return (
        <div className="flex flex-col gap-2 p-3 bg-slate-100 dark:bg-slate-800 rounded-lg border border-border">
            <div className="flex items-center gap-4 flex-wrap">
                <div className="flex items-center gap-2">
                    <BarChart3 className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm font-medium">{totalCount} 个分镜</span>
                </div>
                {changedCount > 0 && (
                    <>
                        <div className="h-4 w-px bg-border" />
                        <Badge variant="default" className="bg-orange-100 dark:bg-orange-900 text-orange-700 dark:text-orange-300 border border-orange-300 dark:border-orange-700">
                            <RefreshCw className="h-3 w-3 mr-1" />
                            {changedCount} 有变更
                        </Badge>
                    </>
                )}
                {hasDurationStats && (
                    <>
                        <div className="h-4 w-px bg-border" />
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Clock className="h-3.5 w-3.5" />
                            <span className="font-medium">
                                {formatTime(currentTotalDuration)} → {formatTime(recommendedTotalDuration)}
                            </span>
                            {Math.abs(durationDelta) > 0.5 && (
                                <span className="text-[11px] text-foreground/70">({durationDeltaLabel})</span>
                            )}
                        </div>
                    </>
                )}
                {targetDuration !== null && targetDuration !== undefined && (
                    <>
                        <div className="h-4 w-px bg-border" />
                        <Badge variant="secondary" className="text-[10px] border border-border bg-background">
                            目标 {formatTime(targetDuration)}
                        </Badge>
                    </>
                )}
                {endFrameRecommendedCount > 0 && (
                    <>
                        <div className="h-4 w-px bg-border" />
                        <Badge variant="default" className="bg-purple-100 dark:bg-purple-900 text-purple-700 dark:text-purple-300 border border-purple-300 dark:border-purple-700">
                            <Target className="h-3 w-3 mr-1" />
                            {endFrameRecommendedCount} 结束帧
                        </Badge>
                    </>
                )}
            </div>
            {targetDuration !== null && targetDuration !== undefined && (
                <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
                    <div className="flex items-center gap-2 flex-1">
                        <span className="whitespace-nowrap w-14 text-foreground/80">当前偏差</span>
                        <div className="flex-1 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                            <div
                                className={formatDeltaClass(currentTargetDelta)}
                                style={{
                                    width: `${Math.min(100, Math.abs((currentTargetDelta || 0) / targetDuration) * 100)}%`,
                                    height: "100%",
                                    backgroundColor: "currentColor",
                                }}
                            />
                        </div>
                        <span className={`font-medium ${formatDeltaClass(currentTargetDelta)} w-12 text-right`}>
                            {formatDelta(currentTargetDelta)}
                        </span>
                    </div>
                    <div className="flex items-center gap-2 flex-1">
                        <span className="whitespace-nowrap w-14 text-foreground/80">应用后</span>
                        <div className="flex-1 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                            <div
                                className={formatDeltaClass(recommendedTargetDelta)}
                                style={{
                                    width: `${Math.min(100, Math.abs((recommendedTargetDelta || 0) / targetDuration) * 100)}%`,
                                    height: "100%",
                                    backgroundColor: "currentColor",
                                }}
                            />
                        </div>
                        <span className={`font-medium ${formatDeltaClass(recommendedTargetDelta)} w-12 text-right`}>
                            {formatDelta(recommendedTargetDelta)}
                        </span>
                    </div>
                </div>
            )}
        </div>
    );
}
