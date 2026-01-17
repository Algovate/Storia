"use client";

import { Sparkles, Video, Palette, Box } from "lucide-react";
import { cn } from "@/lib/infra/utils";
import type { RepresentationType } from "@/lib/style/profiles";

interface RepresentationTypeBadgeProps {
    representationType: RepresentationType | null | undefined;
    size?: "sm" | "md";
    showLabel?: boolean;
}

export function RepresentationTypeBadge({
    representationType,
    size = "md",
    showLabel = true,
}: RepresentationTypeBadgeProps) {
    const type = representationType || "comic";

    const config: Record<RepresentationType, {
        label: string;
        className: string;
        iconClassName: string;
        Icon: typeof Sparkles;
    }> = {
        comic: {
            label: "漫画",
            className: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-200 dark:border-blue-800",
            iconClassName: "text-blue-600 dark:text-blue-400",
            Icon: Sparkles,
        },
        live_action: {
            label: "真人",
            className: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800",
            iconClassName: "text-emerald-600 dark:text-emerald-400",
            Icon: Video,
        },
        anime: {
            label: "动画",
            className: "bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-200 dark:border-purple-800",
            iconClassName: "text-purple-600 dark:text-purple-400",
            Icon: Sparkles,
        },
        illustration: {
            label: "插画",
            className: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-200 dark:border-amber-800",
            iconClassName: "text-amber-600 dark:text-amber-400",
            Icon: Palette,
        },
        three_d: {
            label: "3D",
            className: "bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800",
            iconClassName: "text-slate-600 dark:text-slate-400",
            Icon: Box,
        },
    };

    const modeConfig = config[type];
    const Icon = modeConfig.Icon;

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
