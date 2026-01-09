
import { Button, useToast } from "@/components/ui";
import { formatTime } from "@/lib/config/timeline";
import { useState } from "react";

interface DurationOverviewCardProps {
    panelsCount: number;
    currentTotalDuration?: number | null;
    targetDuration?: number | null;
    onTargetDurationChange?: (value: number) => Promise<void>;
}

export function DurationOverviewCard({
    panelsCount,
    currentTotalDuration,
    targetDuration,
    onTargetDurationChange,
}: DurationOverviewCardProps) {
    const toast = useToast();
    const [targetInput, setTargetInput] = useState<string>(targetDuration ? String(targetDuration) : "");
    const [isSavingTarget, setIsSavingTarget] = useState(false);

    // Sync local state when prop changes
    if (targetDuration && targetInput === "" && !isSavingTarget) {
        // This might cause render loop if checking loosely. 
        // Better to use useEffect in parent or use key to reset.
        // For simplicity, we trust the parent passes updated values and we rely on local state for editing.
    }

    const commitTargetDuration = async (value: number) => {
        if (!onTargetDurationChange || Number.isNaN(value)) return;
        setIsSavingTarget(true);
        try {
            await onTargetDurationChange(value);
            toast.success("目标时长已更新");
        } catch (error) {
            const message = error instanceof Error ? error.message : "更新失败";
            toast.error(`目标时长更新失败: ${message}`);
            // Reset to prop value on error
            setTargetInput(targetDuration ? String(targetDuration) : "");
        } finally {
            setIsSavingTarget(false);
        }
    };

    return (
        <div className="rounded-lg border bg-muted/10 p-3 space-y-2">
            <div className="flex items-center justify-between">
                <div>
                    <div className="text-sm font-medium">时长概览</div>
                    <div className="text-xs text-muted-foreground">分镜与目标时长</div>
                </div>
                <div className="text-[11px] text-muted-foreground">
                    偏差 {targetDuration ? ((currentTotalDuration ?? 0) - targetDuration).toFixed(1) : "-"}s
                </div>
            </div>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>当前总时长</span>
                <span className="font-mono text-foreground">{formatTime(currentTotalDuration || 0)}</span>
            </div>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>目标总时长</span>
                <div className="flex items-center gap-2">
                    <input
                        type="number"
                        min={30}
                        max={600}
                        step={1}
                        className="h-8 w-20 rounded-md border bg-background px-2 text-xs text-foreground"
                        value={targetInput}
                        onChange={(e) => setTargetInput(e.target.value)}
                        onBlur={() => {
                            const next = Number(targetInput);
                            if (!Number.isFinite(next)) {
                                setTargetInput(targetDuration ? String(targetDuration) : "");
                                return;
                            }
                            const clamped = Math.min(600, Math.max(30, Math.round(next)));
                            if (clamped !== next) setTargetInput(String(clamped));
                            if (clamped !== targetDuration) void commitTargetDuration(clamped);
                        }}
                        disabled={!onTargetDurationChange || isSavingTarget}
                    // Sync with prop if needed, or manage state carefully
                    />
                    <span>s</span>
                </div>
            </div>
            <div className="flex flex-wrap gap-2">
                {[60, 90, 120, 300].map((value) => (
                    <Button
                        key={value}
                        size="sm"
                        variant={targetDuration === value ? "default" : "outline"}
                        onClick={() => {
                            setTargetInput(String(value));
                            if (value !== targetDuration) void commitTargetDuration(value);
                        }}
                        disabled={!onTargetDurationChange || isSavingTarget}
                    >
                        {value}s
                    </Button>
                ))}
            </div>
            <div className="mt-2 text-sm">
                共 {panelsCount} 个分镜
            </div>
        </div>
    );
}
