import { Badge } from "@/components/ui";
import { BarChart3, RefreshCw, Target, Clock } from "lucide-react";
import { formatTime } from "@/lib/timelineConfig";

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
        <div className="flex flex-col gap-2 p-3 bg-muted/50 rounded-lg">
            <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-muted-foreground" />
                <span className="text-sm font-medium">{totalCount} 个分镜</span>
            </div>
            <div className="h-4 w-px bg-border" />
            <div className="flex items-center gap-2">
                <Badge variant="default" className="bg-orange-500/20 text-orange-600 dark:text-orange-400 border-orange-500/30">
                    <RefreshCw className="h-3 w-3 mr-1" />
                    {changedCount} 有变更
                </Badge>
            </div>
            {hasDurationStats && (
                <>
                    <div className="h-4 w-px bg-border" />
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Clock className="h-3.5 w-3.5" />
                        <span className="font-medium">
                            {formatTime(currentTotalDuration)} → {formatTime(recommendedTotalDuration)}
                        </span>
                        <span className="text-[11px] text-muted-foreground/80">({durationDeltaLabel})</span>
                    </div>
                </>
            )}
            {targetDuration !== null && targetDuration !== undefined && (
                <>
                    <div className="h-4 w-px bg-border" />
                    <div className="flex items-center gap-2">
                        <Badge variant="secondary" className="text-[10px] border border-border/60">
                            目标 {formatTime(targetDuration)}
                        </Badge>
                        {formatDelta(currentTargetDelta) && (
                            <span className={`text-xs font-medium ${formatDeltaClass(currentTargetDelta)}`}>
                                当前偏差 {formatDelta(currentTargetDelta)}
                            </span>
                        )}
                        {formatDelta(recommendedTargetDelta) && (
                            <span className={`text-xs font-medium ${formatDeltaClass(recommendedTargetDelta)}`}>
                                建议偏差 {formatDelta(recommendedTargetDelta)}
                            </span>
                        )}
                    </div>
                </>
            )}
            {endFrameRecommendedCount > 0 && (
                <>
                    <div className="h-4 w-px bg-border" />
                    <div className="flex items-center gap-2">
                        <Badge variant="default" className="bg-purple-500/20 text-purple-600 dark:text-purple-400 border-purple-500/30">
                            <Target className="h-3 w-3 mr-1" />
                            {endFrameRecommendedCount} 建议结束帧
                        </Badge>
                    </div>
                </>
            )}
            </div>
            {targetDuration !== null && targetDuration !== undefined && (
                <div className="grid grid-cols-2 gap-3 text-[10px] text-muted-foreground">
                    <div className="flex items-center gap-2">
                        <span className="whitespace-nowrap">当前偏差</span>
                        <div className="flex-1 h-1.5 bg-muted/40 rounded-full overflow-hidden">
                            <div
                                className={formatDeltaClass(currentTargetDelta)}
                                style={{
                                    width: `${Math.min(100, Math.abs((currentTargetDelta || 0) / targetDuration) * 100)}%`,
                                    height: "100%",
                                    backgroundColor: "currentColor",
                                }}
                            />
                        </div>
                    </div>
                    <div className="flex items-center gap-2">
                        <span className="whitespace-nowrap">应用后偏差</span>
                        <div className="flex-1 h-1.5 bg-muted/40 rounded-full overflow-hidden">
                            <div
                                className={formatDeltaClass(recommendedTargetDelta)}
                                style={{
                                    width: `${Math.min(100, Math.abs((recommendedTargetDelta || 0) / targetDuration) * 100)}%`,
                                    height: "100%",
                                    backgroundColor: "currentColor",
                                }}
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
