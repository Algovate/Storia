"use client";

import { Button } from "@/components/ui";
import { Eye, EyeOff, Type, Zap, HelpCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SubtitleType } from "@/types/subtitleTypes";

// Re-export for backward compatibility
export type { SubtitleType };

interface SubtitleTypeToggleProps {
    value: SubtitleType;
    onChange: (value: SubtitleType) => void;
    size?: "sm" | "lg";
    comicMode?: string; // "normal" | "action" - to determine available options
}

const optionTooltips: Record<SubtitleType, string> = {
    all: "显示所有字幕（对话和音效）",
    dialogue: "仅显示对话气泡",
    sfx: "仅显示音效文字",
    none: "隐藏所有字幕，显示纯净画面",
};

export function SubtitleTypeToggle({
    value,
    onChange,
    size = "sm",
    comicMode = "normal",
}: SubtitleTypeToggleProps) {
    const isActionMode = comicMode === "action";
    
    // In Normal Mode, only show "all" and "none" (no SFX available)
    const allOptions: Array<{ value: SubtitleType; label: string; icon: typeof Eye; tooltip: string }> = [
        { value: "all", label: "全部", icon: Eye, tooltip: optionTooltips.all },
        { value: "dialogue", label: "对话", icon: Type, tooltip: optionTooltips.dialogue },
        { value: "sfx", label: "SFX", icon: Zap, tooltip: optionTooltips.sfx },
        { value: "none", label: "无", icon: EyeOff, tooltip: optionTooltips.none },
    ];
    
    const options = isActionMode 
        ? allOptions 
        : allOptions.filter(opt => opt.value === "all" || opt.value === "none");

    return (
        <div className="inline-flex items-center gap-1.5">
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
                                "gap-1.5 relative group",
                                size === "sm" ? "h-8 px-2.5" : "h-9 px-3",
                                isSelected && "shadow-sm"
                            )}
                            title={option.tooltip}
                        >
                            <Icon className={cn(size === "sm" ? "h-3.5 w-3.5" : "h-4 w-4")} />
                            <span className="text-xs font-medium">{option.label}</span>
                        </Button>
                    );
                })}
            </div>
            {/* Help tooltip */}
            <div className="relative group">
                <HelpCircle className="h-4 w-4 text-muted-foreground cursor-help" />
                <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block z-50">
                    <div className="bg-popover text-popover-foreground text-xs rounded-md px-2 py-1.5 shadow-md border max-w-[200px] whitespace-normal">
                        <p className="font-medium mb-1">字幕显示模式</p>
                        <ul className="space-y-0.5 text-muted-foreground">
                            <li>• 全部：显示对话和音效</li>
                            <li>• 对话：仅显示对话气泡</li>
                            {isActionMode && <li>• SFX：仅显示音效文字</li>}
                            <li>• 无：隐藏所有字幕</li>
                        </ul>
                    </div>
                </div>
            </div>
        </div>
    );
}

