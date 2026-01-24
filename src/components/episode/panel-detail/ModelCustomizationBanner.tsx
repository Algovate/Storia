"use client";

import { Info } from "lucide-react";
import { cn } from "@/lib/infra/utils";

interface ModelCustomizationBannerProps {
    modelType: "video" | "image";
    className?: string;
}

const BANNER_CONFIG = {
    video: {
        bgClass: "bg-blue-50 dark:bg-blue-950",
        textClass: "text-blue-700 dark:text-blue-300",
        label: "视频",
    },
    image: {
        bgClass: "bg-purple-50 dark:bg-purple-950",
        textClass: "text-purple-700 dark:text-purple-300",
        label: "图像",
    },
} as const;

export function ModelCustomizationBanner({
    modelType,
    className,
}: ModelCustomizationBannerProps) {
    const config = BANNER_CONFIG[modelType];

    return (
        <div
            className={cn(
                "flex items-center gap-2 px-3 py-2 rounded-lg text-sm",
                config.bgClass,
                config.textClass,
                className
            )}
        >
            <Info className="h-4 w-4 flex-shrink-0" />
            <span>此分镜使用自定义{config.label}模型，覆盖剧集默认设置</span>
        </div>
    );
}
