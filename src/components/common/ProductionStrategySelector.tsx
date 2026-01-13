import { CompactSelect, LockedBadge } from "@/components/ui";
import { ProductionStrategy, getStrategyLabel, calculateOptimizedSpecs, TargetResolution } from "@/lib/optimization/resolutionStrategy";
import { Button } from "@/components/ui/Button";
import { Wand2 } from "lucide-react";
import { useState } from "react";

interface ProductionStrategySelectorProps {
    currentAspectRatio: string;
    onApply: (specs: { imageResolution: string; videoModel?: string }) => void;
    value?: string;
    onChange?: (strategy: string) => void;
    disabled?: boolean;
    className?: string;
}

export function ProductionStrategySelector({
    currentAspectRatio,
    onApply,
    value = "balanced",
    onChange,
    disabled = false,
    className
}: ProductionStrategySelectorProps) {
    // Strategy is now controlled by parent via `value`
    // We still keep targetRes internal as it's a modifier for the calculation
    const [targetRes, setTargetRes] = useState<TargetResolution>("1080p");

    const handleApply = () => {
        const specs = calculateOptimizedSpecs(value as ProductionStrategy, targetRes, {
            aspectRatio: currentAspectRatio
        });

        onApply({
            imageResolution: specs.imageResolution,
            // Optional: could pass this if we map it to valid IDs
            videoModel: specs.videoModel
        });
    };

    const targetResOptions = [
        { value: "720p", label: "720p (Web/Mobile)" },
        { value: "1080p", label: "1080p (HD)" },
        { value: "4k", label: "4K (Ultra HD)" },
    ];

    const strategyOptions = [
        { value: "cost-saving", label: getStrategyLabel("cost-saving") },
        { value: "balanced", label: getStrategyLabel("balanced") },
        { value: "quality", label: getStrategyLabel("quality") },
    ];

    return (
        <div className={`flex flex-col gap-3 p-4 rounded-lg bg-muted/40 border ${className} ${disabled ? "opacity-75" : ""
            }`}>
            <div className="flex items-center gap-2">
                <Wand2 className="h-4 w-4 text-primary" />
                <span className="text-sm font-medium">一键优化配置 (Auto-Optimize)</span>
                {disabled && <LockedBadge />}
            </div>

            <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                    <CompactSelect
                        label="目标分辨率"
                        value={targetRes}
                        options={targetResOptions}
                        onChange={(v) => setTargetRes(v as TargetResolution)}
                        disabled={disabled}
                    />
                    <CompactSelect
                        label="优化策略"
                        value={value}
                        options={strategyOptions}
                        onChange={(v) => onChange?.(v)}
                        disabled={disabled}
                    />
                </div>

                <div className="flex items-center justify-between">
                    <p className="text-[10px] text-muted-foreground">
                        {targetRes === "720p" && value === "cost-saving" ? "推荐使用 1K 图片并减少分辨率以降低成本。" :
                            targetRes === "1080p" ? "标准高清产出配置。" :
                                "根据选择自动计算最优参数。"}
                    </p>
                    <Button
                        size="sm"
                        variant="secondary"
                        onClick={handleApply}
                        className="h-8 text-xs whitespace-nowrap"
                        disabled={disabled}
                    >
                        应用配置
                    </Button>
                </div>
            </div>
        </div>
    );
}
