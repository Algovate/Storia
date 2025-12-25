"use client";

import { Sparkles, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

interface ComicModeBadgeProps {
    mode: string | null | undefined; // "normal" | "action" | null | undefined
    size?: "sm" | "md";
    showLabel?: boolean;
}

export function ComicModeBadge({
    mode,
    size = "md",
    showLabel = true,
}: ComicModeBadgeProps) {
    // Default to "normal" if mode is not set
    const comicMode = mode || "normal";
    
    const isAction = comicMode === "action";
    const Icon = isAction ? Zap : Sparkles;
    
    const config = {
        normal: {
            label: "普通模式",
            className: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800",
            iconClassName: "text-blue-600 dark:text-blue-400",
        },
        action: {
            label: "动作模式",
            className: "bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-200 dark:border-orange-800",
            iconClassName: "text-orange-600 dark:text-orange-400",
        },
    };
    
    const modeConfig = config[isAction ? "action" : "normal"];

    return (
        <div
            className={cn(
                "inline-flex items-center gap-1.5 rounded-full font-medium border",
                modeConfig.className,
                size === "sm" ? "px-2 py-0.5 text-xs" : "px-3 py-1 text-sm"
            )}
            title={modeConfig.label}
        >
            <Icon
                className={cn(
                    modeConfig.iconClassName,
                    size === "sm" ? "h-3 w-3" : "h-4 w-4"
                )}
            />
            {showLabel && <span>{modeConfig.label}</span>}
        </div>
    );
}

