"use client";

import { EpisodeStatus } from "@prisma/client";
import { EPISODE_STATUS_CONFIG } from "@/lib/config/constants";
import { cn } from "@/lib/infra/utils";

interface EpisodeStatusBadgeProps {
    status: EpisodeStatus;
    showLabel?: boolean;
    size?: "sm" | "md";
    className?: string;
}

export function EpisodeStatusBadge({
    status,
    showLabel = true,
    size = "md",
    className,
}: EpisodeStatusBadgeProps) {
    const config = EPISODE_STATUS_CONFIG[status];

    return (
        <div
            className={cn(
                "inline-flex items-center gap-1.5 rounded-full font-medium",
                size === "sm" ? "px-2 py-0.5 text-xs" : "px-3 py-1 text-sm",
                className
            )}
            title={config.description}
        >
            <span
                className={cn(
                    "rounded-full",
                    config.color,
                    size === "sm" ? "h-1.5 w-1.5" : "h-2 w-2"
                )}
            />
            {showLabel && <span>{config.label}</span>}
        </div>
    );
}

