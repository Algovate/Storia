"use client";

import { Button } from "@/components/ui";
import { Eye, EyeOff, Type, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SubtitleType } from "@/types/subtitleTypes";

// Re-export for backward compatibility
export type { SubtitleType };

interface SubtitleTypeToggleProps {
    value: SubtitleType;
    onChange: (value: SubtitleType) => void;
    size?: "sm" | "lg";
}

export function SubtitleTypeToggle({
    value,
    onChange,
    size = "sm",
}: SubtitleTypeToggleProps) {
    const options: Array<{ value: SubtitleType; label: string; icon: typeof Eye }> = [
        { value: "all", label: "全部", icon: Eye },
        { value: "dialogue", label: "对话", icon: Type },
        { value: "sfx", label: "SFX", icon: Zap },
        { value: "none", label: "无", icon: EyeOff },
    ];

    return (
        <div className="inline-flex items-center gap-1 bg-muted/50 p-1 rounded-lg">
            {options.map((option) => {
                const Icon = option.icon;
                const isSelected = value === option.value;
                return (
                    <Button
                        key={option.value}
                        variant={isSelected ? "default" : "ghost"}
                        size={size === "sm" ? "sm" : "lg"}
                        onClick={() => onChange(option.value)}
                        className={cn(
                            "gap-1.5",
                            size === "sm" ? "h-8 px-2.5" : "h-9 px-3",
                            isSelected && "shadow-sm"
                        )}
                    >
                        <Icon className={cn(size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4")} />
                        <span className="text-xs font-medium">{option.label}</span>
                    </Button>
                );
            })}
        </div>
    );
}

