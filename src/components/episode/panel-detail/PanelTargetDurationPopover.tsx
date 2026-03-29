"use client";

import { Check } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/infra/utils";
import {
    formatDurationSeconds,
    getModelDurationHint,
    type TargetDurationConfig,
} from "./panelTargetDurationUtils";

interface PanelTargetDurationPopoverProps {
    config: TargetDurationConfig;
    customDurationError: string | null;
    customDurationInput: string;
    displayDuration: number;
    durationOptions: number[];
    isUpdating: boolean;
    onCustomDurationChange: (value: string) => void;
    onCustomDurationSubmit: () => void;
    onDurationSelect: (duration: number) => void;
}

export function PanelTargetDurationPopover({
    config,
    customDurationError,
    customDurationInput,
    displayDuration,
    durationOptions,
    isUpdating,
    onCustomDurationChange,
    onCustomDurationSubmit,
    onDurationSelect,
}: PanelTargetDurationPopoverProps) {
    return (
        <div className="w-[320px] rounded-lg border border-border/70 bg-popover p-3 shadow-lg">
            <div className="mb-2 text-[11px] font-medium text-foreground">推荐时长</div>

            <div className="mb-3 grid grid-cols-3 gap-2">
                {durationOptions.map((duration) => {
                    const isSelected = displayDuration === duration;

                    return (
                        <button
                            key={duration}
                            onClick={() => onDurationSelect(duration)}
                            className={cn(
                                "flex items-center justify-between rounded-md border px-2.5 py-2 text-left text-sm transition-colors",
                                isSelected
                                    ? "border-primary bg-primary/10 text-primary"
                                    : "border-border hover:bg-accent"
                            )}
                            type="button"
                        >
                            <span className="font-mono">{formatDurationSeconds(duration)}s</span>
                            {isSelected && <Check className="h-3.5 w-3.5 shrink-0" />}
                        </button>
                    );
                })}
            </div>

            {durationOptions.length === 0 && (
                <div className="mb-3 px-3 py-2 text-center text-sm text-muted-foreground">
                    无可用时长选项
                </div>
            )}

            <div className="space-y-1.5">
                <div className="text-[11px] font-medium text-foreground">手动输入（秒）</div>
                <div className="flex items-center gap-2">
                    <Input
                        type="number"
                        min={config.minDuration}
                        max={config.maxDuration}
                        step={0.5}
                        value={customDurationInput}
                        onChange={(event) => onCustomDurationChange(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === "Enter") {
                                event.preventDefault();
                                onCustomDurationSubmit();
                            }
                        }}
                        className={cn(
                            "h-8 text-sm",
                            customDurationError && "border-red-300 focus-visible:ring-red-500"
                        )}
                    />
                    <Button
                        type="button"
                        size="sm"
                        className="h-8 shrink-0"
                        disabled={isUpdating || !!customDurationError}
                        onClick={onCustomDurationSubmit}
                    >
                        应用
                    </Button>
                </div>
                {customDurationError ? (
                    <div className="text-[10px] text-red-600 dark:text-red-400">{customDurationError}</div>
                ) : (
                    <div className="text-[10px] text-muted-foreground">{getModelDurationHint(config)}</div>
                )}
            </div>
        </div>
    );
}
