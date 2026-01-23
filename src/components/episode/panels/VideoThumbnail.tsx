"use client";

import { Play } from "lucide-react";
import { normalizeMediaUrl } from "@/lib/utils/pathUtils";
import { cn } from "@/lib/infra/utils";

interface VideoThumbnailProps {
    videoUrl: string;
    posterUrl?: string | null;
    onClick: () => void;
    className?: string;
    playButtonSize?: "sm" | "md" | "lg";
}

const playButtonSizes = {
    sm: "h-8 w-8",
    md: "h-10 w-10",
    lg: "h-12 w-12",
};

const playIconSizes = {
    sm: "h-4 w-4",
    md: "h-5 w-5",
    lg: "h-6 w-6",
};

export function VideoThumbnail({
    videoUrl,
    posterUrl,
    onClick,
    className = "",
    playButtonSize = "md",
}: VideoThumbnailProps) {
    return (
        <div
            className={cn("absolute inset-0 cursor-pointer group/video", className)}
            onClick={(e) => {
                e.stopPropagation();
                onClick();
            }}
        >
            <video
                src={normalizeMediaUrl(videoUrl) ?? videoUrl}
                poster={posterUrl || undefined}
                className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                style={{
                    filter: "contrast(1.15) saturate(1.2) brightness(1.05)",
                }}
                preload="metadata"
            />
            {/* Play button overlay */}
            <div className="absolute inset-0 flex items-center justify-center bg-black/20 group-hover/video:bg-black/30 transition-colors">
                <div
                    className={cn(
                        playButtonSizes[playButtonSize],
                        "rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center shadow-lg group-hover/video:scale-110 transition-transform"
                    )}
                >
                    <Play
                        className={cn(playIconSizes[playButtonSize], "text-black ml-0.5")}
                        fill="currentColor"
                    />
                </div>
            </div>
        </div>
    );
}
